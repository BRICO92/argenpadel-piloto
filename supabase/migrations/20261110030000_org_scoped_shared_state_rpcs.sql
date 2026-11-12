-- Replace global tournament RPCs with organization-scoped, membership-checked
-- implementations. Existing signatures are removed so clients cannot keep
-- calling the legacy global write path.
CREATE OR REPLACE FUNCTION public.persist_app_shared_state_batch(
  p_organization_id uuid,
  p_entries jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
DECLARE
  v_tournament_id text;
  v_existing_tournament_state jsonb;
  v_has_tournament_archive boolean := false;
BEGIN
  IF p_organization_id IS NULL OR NOT private.can_manage_org(p_organization_id) THEN
    RAISE EXCEPTION 'Organization management permission is required'
      USING ERRCODE = '42501';
  END IF;

  IF jsonb_typeof(p_entries) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Expected a JSON array of shared-state entries'
      USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_entries) < 1 OR jsonb_array_length(p_entries) > 6 THEN
    RAISE EXCEPTION 'Expected between 1 and 6 shared-state entries'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE jsonb_typeof(entry.value) IS DISTINCT FROM 'object'
       OR COALESCE(entry.value ->> 'state_key', '') = ''
       OR jsonb_typeof(entry.value -> 'data') IS DISTINCT FROM 'object'
       OR NOT (
         entry.value ->> 'state_key' = 'active_tournament'
         OR (entry.value ->> 'state_key') ~ '^pilot_(fixture|results|schedule|tournament_state|tournament_archive|knockout|padeliq|pairs)_[0-9a-fA-F-]{36}$'
       )
  ) THEN
    RAISE EXCEPTION 'Shared-state batch contains an invalid key or payload'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    GROUP BY entry.value ->> 'state_key' HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Shared-state batch contains duplicate keys'
      USING ERRCODE = '22023';
  END IF;

  SELECT min(regexp_replace(entry.value ->> 'state_key',
                            '^pilot_(fixture|results|schedule|tournament_state|tournament_archive|knockout|padeliq|pairs)_',
                            ''))
    INTO v_tournament_id
  FROM jsonb_array_elements(p_entries) AS entry(value)
  WHERE entry.value ->> 'state_key' <> 'active_tournament';

  IF v_tournament_id IS NULL OR v_tournament_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     OR EXISTS (
       SELECT 1
       FROM jsonb_array_elements(p_entries) AS entry(value)
       WHERE entry.value ->> 'state_key' <> 'active_tournament'
         AND regexp_replace(entry.value ->> 'state_key',
                            '^pilot_(fixture|results|schedule|tournament_state|tournament_archive|knockout|padeliq|pairs)_',
                            '') IS DISTINCT FROM v_tournament_id
     ) THEN
    RAISE EXCEPTION 'Shared-state batch must belong to exactly one valid tournament'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = v_tournament_id::uuid
      AND t.organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Tournament does not belong to the selected organization'
      USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE CASE
      WHEN entry.value ->> 'state_key' = 'active_tournament'
        THEN COALESCE(entry.value -> 'data' ->> 'id',
                      entry.value -> 'data' ->> 'createdAt') IS DISTINCT FROM v_tournament_id
      WHEN entry.value ->> 'state_key' LIKE 'pilot_tournament_archive_%'
        THEN COALESCE(entry.value -> 'data' ->> 'id',
                      entry.value -> 'data' ->> 'tournamentId') IS DISTINCT FROM v_tournament_id
      ELSE entry.value -> 'data' ->> 'tournamentId' IS DISTINCT FROM v_tournament_id
    END
  ) THEN
    RAISE EXCEPTION 'Shared-state payload tournamentId does not match its key'
      USING ERRCODE = '22023';
  END IF;

  -- Finalization may be written through this generic state RPC. Permit the
  -- transition into FINALIZADO once, then reject every later write. Locking
  -- the state row serializes edits against a concurrent finalization.
  SELECT shared.data
    INTO v_existing_tournament_state
  FROM public.app_shared_state AS shared
  WHERE shared.organization_id = p_organization_id
    AND shared.state_key = 'pilot_tournament_state_' || v_tournament_id
  FOR UPDATE;

  IF FOUND AND upper(COALESCE(
    NULLIF(v_existing_tournament_state ->> 'phase', ''),
    NULLIF(v_existing_tournament_state ->> 'status', ''),
    NULLIF(v_existing_tournament_state -> 'tournament' ->> 'status', ''),
    ''
  )) IN ('FINALIZADO', 'FINISHED', 'COMPLETED') THEN
    RAISE EXCEPTION 'Finalized tournaments are immutable'
      USING ERRCODE = '55000';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.app_shared_state AS archive
    WHERE archive.organization_id = p_organization_id
      AND archive.state_key = 'pilot_tournament_archive_' || v_tournament_id
  ) INTO v_has_tournament_archive;

  IF v_has_tournament_archive THEN
    RAISE EXCEPTION 'Archived tournaments are immutable'
      USING ERRCODE = '55000';
  END IF;

  INSERT INTO public.app_shared_state (organization_id, state_key, data, updated_at)
  SELECT p_organization_id,
         entry.value ->> 'state_key',
         entry.value -> 'data',
         COALESCE(NULLIF(entry.value ->> 'updated_at', '')::timestamptz, now())
  FROM jsonb_array_elements(p_entries) AS entry(value)
  ORDER BY entry.value ->> 'state_key'
  ON CONFLICT (organization_id, state_key) DO UPDATE
    SET data = EXCLUDED.data,
        updated_at = EXCLUDED.updated_at;
END;
$function$;

-- Defense in depth for direct PostgREST writes and canonical tournament rows.
-- The RPC guards below protect their own entry points; this trigger also
-- protects every authenticated write path that reaches these tables directly.
CREATE OR REPLACE FUNCTION private.prevent_finalized_tournament_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
DECLARE
  v_organization_id uuid;
  v_tournament_id text;
  v_state jsonb;
  v_state_exists boolean := false;
  v_state_final boolean := false;
  v_tournament_status text;
  v_archive_exists boolean := false;
  v_new_state_final boolean := false;
BEGIN
  IF TG_TABLE_NAME = 'tournaments' THEN
    v_organization_id := OLD.organization_id;
    v_tournament_id := OLD.id::text;

    IF OLD.status::text IN ('FINISHED', 'CANCELLED') THEN
      RAISE EXCEPTION 'Finished or cancelled tournaments are immutable'
        USING ERRCODE = '55000';
    END IF;

    SELECT shared.data
      INTO v_state
    FROM public.app_shared_state AS shared
    WHERE shared.organization_id = v_organization_id
      AND shared.state_key = 'pilot_tournament_state_' || v_tournament_id
    FOR UPDATE;
    v_state_exists := FOUND;
    v_state_final := v_state_exists AND upper(COALESCE(
      NULLIF(v_state ->> 'phase', ''),
      NULLIF(v_state ->> 'status', ''),
      NULLIF(v_state -> 'tournament' ->> 'status', ''),
      ''
    )) IN ('FINALIZADO', 'FINISHED', 'COMPLETED');

    SELECT EXISTS (
      SELECT 1
      FROM public.app_shared_state AS archive
      WHERE archive.organization_id = v_organization_id
        AND archive.state_key = 'pilot_tournament_archive_' || v_tournament_id
    ) INTO v_archive_exists;

    IF v_state_final OR v_archive_exists THEN
      RAISE EXCEPTION 'Finalized or archived tournaments cannot be changed or deleted'
        USING ERRCODE = '55000';
    END IF;

    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  -- Archive rows are append-only. A first, well-formed finalization archive is
  -- accepted; ON CONFLICT updates and later edits are rejected.
  v_tournament_id := substring(
    NEW.state_key FROM '^pilot_tournament_archive_([0-9a-fA-F-]{36})
  p_organization_id uuid,
  p_tournament_id text,
  p_entries jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
DECLARE
  v_tournament_uuid uuid;
  v_expected_keys text[];
  v_config jsonb;
  v_name text;
  v_slug text;
  v_format public.tournament_format;
  v_persisted_tournament_id uuid;
  v_existing_organization_id uuid;
  v_existing_status text;
  v_existing_tournament_state jsonb;
  v_has_tournament_archive boolean := false;
BEGIN
  IF p_organization_id IS NULL OR NOT private.can_manage_org(p_organization_id) THEN
    RAISE EXCEPTION 'Organization management permission is required'
      USING ERRCODE = '42501';
  END IF;
  IF p_tournament_id IS NULL
     OR p_tournament_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'A valid UUID tournament ID is required'
      USING ERRCODE = '22023';
  END IF;
  v_tournament_uuid := p_tournament_id::uuid;

  v_expected_keys := ARRAY[
    'pilot_fixture_' || p_tournament_id,
    'pilot_results_' || p_tournament_id,
    'pilot_schedule_' || p_tournament_id,
    'pilot_knockout_' || p_tournament_id,
    'pilot_padeliq_' || p_tournament_id,
    'pilot_pairs_' || p_tournament_id,
    'pilot_tournament_state_' || p_tournament_id,
    'club_info',
    'active_tournament',
    'pilot_tournament_list'
  ];

  IF jsonb_typeof(p_entries) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Tournament creation payload must be a JSON array'
      USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_entries) <> 10 THEN
    RAISE EXCEPTION 'Tournament creation requires exactly 10 state entries'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE jsonb_typeof(entry.value) IS DISTINCT FROM 'object'
       OR COALESCE(entry.value ->> 'state_key', '') = ''
       OR jsonb_typeof(entry.value -> 'data') IS DISTINCT FROM 'object'
       OR NOT ((entry.value ->> 'state_key') = ANY(v_expected_keys))
  ) THEN
    RAISE EXCEPTION 'Tournament creation contains an unexpected key or payload'
      USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(DISTINCT entry.value ->> 'state_key')
      FROM jsonb_array_elements(p_entries) AS entry(value)) <> 10 THEN
    RAISE EXCEPTION 'Tournament creation has missing or duplicate state entries'
      USING ERRCODE = '22023';
  END IF;

  SELECT entry.value -> 'data' INTO v_config
  FROM jsonb_array_elements(p_entries) AS entry(value)
  WHERE entry.value ->> 'state_key' = 'active_tournament';
  IF COALESCE(v_config ->> 'id', v_config ->> 'createdAt') IS DISTINCT FROM p_tournament_id THEN
    RAISE EXCEPTION 'Active tournament does not match the requested tournament ID'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' = ANY(ARRAY[
      'pilot_fixture_' || p_tournament_id,
      'pilot_results_' || p_tournament_id,
      'pilot_schedule_' || p_tournament_id,
      'pilot_knockout_' || p_tournament_id,
      'pilot_padeliq_' || p_tournament_id,
      'pilot_pairs_' || p_tournament_id,
      'pilot_tournament_state_' || p_tournament_id
    ])
    AND entry.value -> 'data' ->> 'tournamentId' IS DISTINCT FROM p_tournament_id
  ) THEN
    RAISE EXCEPTION 'Scoped tournament state does not match the requested tournament ID'
      USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' = 'pilot_tournament_list'
      AND jsonb_typeof(entry.value -> 'data' -> 'tournaments') = 'array'
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(entry.value -> 'data' -> 'tournaments') AS item(value)
        WHERE item.value ->> 'id' = p_tournament_id
      )
  ) THEN
    RAISE EXCEPTION 'Tournament registry must include the new tournament'
      USING ERRCODE = '22023';
  END IF;

  v_name := COALESCE(
    NULLIF(btrim(v_config ->> 'tournamentName'), ''),
    NULLIF(btrim(v_config ->> 'name'), ''),
    NULLIF(concat_ws(' · ',
      NULLIF(btrim(v_config ->> 'clubName'), ''),
      NULLIF(btrim(v_config ->> 'type'), ''),
      NULLIF(btrim(v_config ->> 'category'), ''),
      CASE WHEN v_config ->> 'suma' IS NOT NULL THEN 'SUMA ' || (v_config ->> 'suma') END
    ), ''),
    'Torneo ' || left(p_tournament_id, 8)
  );
  v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'))
            || '-' || left(replace(p_tournament_id, '-', ''), 8);
  v_format := CASE upper(COALESCE(v_config ->> 'type', 'AMERICANO'))
    WHEN 'CAP' THEN 'TRADITIONAL_DRAW'::public.tournament_format
    ELSE 'AMERICANO'::public.tournament_format
  END;

  INSERT INTO public.tournaments (
    id, organization_id, name, slug, format, status, settings, created_by
  ) VALUES (
    v_tournament_uuid, p_organization_id, v_name, v_slug, v_format, 'DRAFT',
    jsonb_build_object(
      'legacyType', v_config ->> 'type',
      'category', v_config ->> 'category',
      'gender', v_config ->> 'gender',
      'suma', v_config ->> 'suma',
      'courts', v_config ->> 'courts'
    ),
    auth.uid()
  )
  ON CONFLICT (id) DO UPDATE
    SET name = EXCLUDED.name,
        settings = EXCLUDED.settings,
        updated_at = now()
    WHERE public.tournaments.organization_id = p_organization_id
      AND public.tournaments.status = 'DRAFT'
  RETURNING id INTO v_persisted_tournament_id;

  -- A conflict that did not update is never treated as a successful retry.
  -- Re-read under a row lock to distinguish a foreign tenant from a
  -- tournament that has already left DRAFT. The ON CONFLICT predicate above
  -- is the actual concurrency-safe guard: a concurrent finalization wins.
  IF v_persisted_tournament_id IS DISTINCT FROM v_tournament_uuid THEN
    SELECT tournament.organization_id, tournament.status
      INTO v_existing_organization_id, v_existing_status
    FROM public.tournaments AS tournament
    WHERE tournament.id = v_tournament_uuid
    FOR UPDATE;

    IF NOT FOUND OR v_existing_organization_id IS DISTINCT FROM p_organization_id THEN
      RAISE EXCEPTION 'Tournament ID is already owned by another organization or is not accessible'
        USING ERRCODE = '42501';
    END IF;

    IF v_existing_status IS DISTINCT FROM 'DRAFT' THEN
      RAISE EXCEPTION 'Only DRAFT tournaments can be updated through the creation transaction'
        USING ERRCODE = '55000';
    END IF;

    RAISE EXCEPTION 'Tournament could not be updated; retry the operation'
      USING ERRCODE = '40001';
  END IF;

  -- The legacy application records finalization in tenant-scoped shared state
  -- and an archive row; it does not reliably update tournaments.status.
  -- Lock the current state row so a concurrent finalization cannot race this
  -- update. The archive check covers older records whose state snapshot differs.
  SELECT shared.data
    INTO v_existing_tournament_state
  FROM public.app_shared_state AS shared
  WHERE shared.organization_id = p_organization_id
    AND shared.state_key = 'pilot_tournament_state_' || p_tournament_id
  FOR UPDATE;

  IF FOUND AND upper(COALESCE(
    NULLIF(v_existing_tournament_state ->> 'phase', ''),
    NULLIF(v_existing_tournament_state ->> 'status', ''),
    NULLIF(v_existing_tournament_state -> 'tournament' ->> 'status', ''),
    ''
  )) IN ('FINALIZADO', 'FINISHED', 'COMPLETED') THEN
    RAISE EXCEPTION 'Finalized tournaments are immutable'
      USING ERRCODE = '55000';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.app_shared_state AS archive
    WHERE archive.organization_id = p_organization_id
      AND archive.state_key = 'pilot_tournament_archive_' || p_tournament_id
  ) INTO v_has_tournament_archive;

  IF v_has_tournament_archive THEN
    RAISE EXCEPTION 'Archived tournaments are immutable'
      USING ERRCODE = '55000';
  END IF;

  INSERT INTO public.app_shared_state (organization_id, state_key, data, updated_at)
  SELECT p_organization_id,
         entry.value ->> 'state_key',
         entry.value -> 'data',
         COALESCE(NULLIF(entry.value ->> 'updated_at', '')::timestamptz, now())
  FROM jsonb_array_elements(p_entries) AS entry(value)
  ORDER BY entry.value ->> 'state_key'
  ON CONFLICT (organization_id, state_key) DO UPDATE
    SET data = EXCLUDED.data,
        updated_at = EXCLUDED.updated_at;
END;
$function$;

-- Compatibility bridge for clients deployed before the tenant-aware RPC
-- contract. It never guesses between organizations: a legacy call is accepted
-- only when the signed-in user has exactly one organization they can manage.
CREATE OR REPLACE FUNCTION private.current_legacy_org_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_organization_count integer;
  v_organization_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required for legacy compatibility calls'
      USING ERRCODE = '42501';
  END IF;

  SELECT count(DISTINCT membership.organization_id),
         min(membership.organization_id::text)::uuid
    INTO v_organization_count, v_organization_id
  FROM public.organization_members AS membership
  WHERE membership.user_id = auth.uid()
    AND private.can_manage_org(membership.organization_id);

  IF v_organization_count <> 1 OR v_organization_id IS NULL THEN
    RAISE EXCEPTION 'Legacy compatibility requires exactly one manageable organization; use the tenant-aware RPC'
      USING ERRCODE = '42501';
  END IF;

  RETURN v_organization_id;
END;
$function$;

GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON FUNCTION private.current_legacy_org_id() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION private.current_legacy_org_id() TO authenticated;

-- Keep the historical signatures temporarily. They derive the tenant only
-- from the authenticated database membership and delegate to the canonical,
-- organization-scoped implementations above.
CREATE OR REPLACE FUNCTION public.persist_app_shared_state_batch(
  p_entries jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
BEGIN
  PERFORM public.persist_app_shared_state_batch(
    private.current_legacy_org_id(),
    p_entries
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_tournament_transaction(
  p_tournament_id text,
  p_entries jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
BEGIN
  PERFORM public.create_tournament_transaction(
    private.current_legacy_org_id(),
    p_tournament_id,
    p_entries
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.persist_app_shared_state_batch(jsonb) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.persist_app_shared_state_batch(jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.create_tournament_transaction(text, jsonb) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_tournament_transaction(text, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.persist_app_shared_state_batch(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.persist_app_shared_state_batch(uuid, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.create_tournament_transaction(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_tournament_transaction(uuid, text, jsonb) TO authenticated;

  );
  IF v_tournament_id IS NOT NULL THEN
    IF TG_OP = 'UPDATE' THEN
      RAISE EXCEPTION 'Tournament archives are immutable'
        USING ERRCODE = '55000';
    END IF;
    IF COALESCE(NEW.data ->> 'id', NEW.data ->> 'tournamentId') IS DISTINCT FROM v_tournament_id
       OR NOT (
         upper(COALESCE(NEW.data ->> 'phase', '')) IN ('FINALIZADO', 'FINISHED', 'COMPLETED')
         OR NULLIF(NEW.data ->> 'finalizedAt', '') IS NOT NULL
       ) THEN
      RAISE EXCEPTION 'Tournament archive payload is invalid'
        USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
  END IF;

  v_tournament_id := substring(
    NEW.state_key FROM '^pilot_(?:fixture|results|schedule|tournament_state|knockout|padeliq|pairs)_([0-9a-fA-F-]{36})
  p_organization_id uuid,
  p_tournament_id text,
  p_entries jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
DECLARE
  v_tournament_uuid uuid;
  v_expected_keys text[];
  v_config jsonb;
  v_name text;
  v_slug text;
  v_format public.tournament_format;
  v_persisted_tournament_id uuid;
  v_existing_organization_id uuid;
  v_existing_status text;
  v_existing_tournament_state jsonb;
  v_has_tournament_archive boolean := false;
BEGIN
  IF p_organization_id IS NULL OR NOT private.can_manage_org(p_organization_id) THEN
    RAISE EXCEPTION 'Organization management permission is required'
      USING ERRCODE = '42501';
  END IF;
  IF p_tournament_id IS NULL
     OR p_tournament_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'A valid UUID tournament ID is required'
      USING ERRCODE = '22023';
  END IF;
  v_tournament_uuid := p_tournament_id::uuid;

  v_expected_keys := ARRAY[
    'pilot_fixture_' || p_tournament_id,
    'pilot_results_' || p_tournament_id,
    'pilot_schedule_' || p_tournament_id,
    'pilot_knockout_' || p_tournament_id,
    'pilot_padeliq_' || p_tournament_id,
    'pilot_pairs_' || p_tournament_id,
    'pilot_tournament_state_' || p_tournament_id,
    'club_info',
    'active_tournament',
    'pilot_tournament_list'
  ];

  IF jsonb_typeof(p_entries) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Tournament creation payload must be a JSON array'
      USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_entries) <> 10 THEN
    RAISE EXCEPTION 'Tournament creation requires exactly 10 state entries'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE jsonb_typeof(entry.value) IS DISTINCT FROM 'object'
       OR COALESCE(entry.value ->> 'state_key', '') = ''
       OR jsonb_typeof(entry.value -> 'data') IS DISTINCT FROM 'object'
       OR NOT ((entry.value ->> 'state_key') = ANY(v_expected_keys))
  ) THEN
    RAISE EXCEPTION 'Tournament creation contains an unexpected key or payload'
      USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(DISTINCT entry.value ->> 'state_key')
      FROM jsonb_array_elements(p_entries) AS entry(value)) <> 10 THEN
    RAISE EXCEPTION 'Tournament creation has missing or duplicate state entries'
      USING ERRCODE = '22023';
  END IF;

  SELECT entry.value -> 'data' INTO v_config
  FROM jsonb_array_elements(p_entries) AS entry(value)
  WHERE entry.value ->> 'state_key' = 'active_tournament';
  IF COALESCE(v_config ->> 'id', v_config ->> 'createdAt') IS DISTINCT FROM p_tournament_id THEN
    RAISE EXCEPTION 'Active tournament does not match the requested tournament ID'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' = ANY(ARRAY[
      'pilot_fixture_' || p_tournament_id,
      'pilot_results_' || p_tournament_id,
      'pilot_schedule_' || p_tournament_id,
      'pilot_knockout_' || p_tournament_id,
      'pilot_padeliq_' || p_tournament_id,
      'pilot_pairs_' || p_tournament_id,
      'pilot_tournament_state_' || p_tournament_id
    ])
    AND entry.value -> 'data' ->> 'tournamentId' IS DISTINCT FROM p_tournament_id
  ) THEN
    RAISE EXCEPTION 'Scoped tournament state does not match the requested tournament ID'
      USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' = 'pilot_tournament_list'
      AND jsonb_typeof(entry.value -> 'data' -> 'tournaments') = 'array'
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(entry.value -> 'data' -> 'tournaments') AS item(value)
        WHERE item.value ->> 'id' = p_tournament_id
      )
  ) THEN
    RAISE EXCEPTION 'Tournament registry must include the new tournament'
      USING ERRCODE = '22023';
  END IF;

  v_name := COALESCE(
    NULLIF(btrim(v_config ->> 'tournamentName'), ''),
    NULLIF(btrim(v_config ->> 'name'), ''),
    NULLIF(concat_ws(' · ',
      NULLIF(btrim(v_config ->> 'clubName'), ''),
      NULLIF(btrim(v_config ->> 'type'), ''),
      NULLIF(btrim(v_config ->> 'category'), ''),
      CASE WHEN v_config ->> 'suma' IS NOT NULL THEN 'SUMA ' || (v_config ->> 'suma') END
    ), ''),
    'Torneo ' || left(p_tournament_id, 8)
  );
  v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'))
            || '-' || left(replace(p_tournament_id, '-', ''), 8);
  v_format := CASE upper(COALESCE(v_config ->> 'type', 'AMERICANO'))
    WHEN 'CAP' THEN 'TRADITIONAL_DRAW'::public.tournament_format
    ELSE 'AMERICANO'::public.tournament_format
  END;

  INSERT INTO public.tournaments (
    id, organization_id, name, slug, format, status, settings, created_by
  ) VALUES (
    v_tournament_uuid, p_organization_id, v_name, v_slug, v_format, 'DRAFT',
    jsonb_build_object(
      'legacyType', v_config ->> 'type',
      'category', v_config ->> 'category',
      'gender', v_config ->> 'gender',
      'suma', v_config ->> 'suma',
      'courts', v_config ->> 'courts'
    ),
    auth.uid()
  )
  ON CONFLICT (id) DO UPDATE
    SET name = EXCLUDED.name,
        settings = EXCLUDED.settings,
        updated_at = now()
    WHERE public.tournaments.organization_id = p_organization_id
      AND public.tournaments.status = 'DRAFT'
  RETURNING id INTO v_persisted_tournament_id;

  -- A conflict that did not update is never treated as a successful retry.
  -- Re-read under a row lock to distinguish a foreign tenant from a
  -- tournament that has already left DRAFT. The ON CONFLICT predicate above
  -- is the actual concurrency-safe guard: a concurrent finalization wins.
  IF v_persisted_tournament_id IS DISTINCT FROM v_tournament_uuid THEN
    SELECT tournament.organization_id, tournament.status
      INTO v_existing_organization_id, v_existing_status
    FROM public.tournaments AS tournament
    WHERE tournament.id = v_tournament_uuid
    FOR UPDATE;

    IF NOT FOUND OR v_existing_organization_id IS DISTINCT FROM p_organization_id THEN
      RAISE EXCEPTION 'Tournament ID is already owned by another organization or is not accessible'
        USING ERRCODE = '42501';
    END IF;

    IF v_existing_status IS DISTINCT FROM 'DRAFT' THEN
      RAISE EXCEPTION 'Only DRAFT tournaments can be updated through the creation transaction'
        USING ERRCODE = '55000';
    END IF;

    RAISE EXCEPTION 'Tournament could not be updated; retry the operation'
      USING ERRCODE = '40001';
  END IF;

  -- The legacy application records finalization in tenant-scoped shared state
  -- and an archive row; it does not reliably update tournaments.status.
  -- Lock the current state row so a concurrent finalization cannot race this
  -- update. The archive check covers older records whose state snapshot differs.
  SELECT shared.data
    INTO v_existing_tournament_state
  FROM public.app_shared_state AS shared
  WHERE shared.organization_id = p_organization_id
    AND shared.state_key = 'pilot_tournament_state_' || p_tournament_id
  FOR UPDATE;

  IF FOUND AND upper(COALESCE(
    NULLIF(v_existing_tournament_state ->> 'phase', ''),
    NULLIF(v_existing_tournament_state ->> 'status', ''),
    NULLIF(v_existing_tournament_state -> 'tournament' ->> 'status', ''),
    ''
  )) IN ('FINALIZADO', 'FINISHED', 'COMPLETED') THEN
    RAISE EXCEPTION 'Finalized tournaments are immutable'
      USING ERRCODE = '55000';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.app_shared_state AS archive
    WHERE archive.organization_id = p_organization_id
      AND archive.state_key = 'pilot_tournament_archive_' || p_tournament_id
  ) INTO v_has_tournament_archive;

  IF v_has_tournament_archive THEN
    RAISE EXCEPTION 'Archived tournaments are immutable'
      USING ERRCODE = '55000';
  END IF;

  INSERT INTO public.app_shared_state (organization_id, state_key, data, updated_at)
  SELECT p_organization_id,
         entry.value ->> 'state_key',
         entry.value -> 'data',
         COALESCE(NULLIF(entry.value ->> 'updated_at', '')::timestamptz, now())
  FROM jsonb_array_elements(p_entries) AS entry(value)
  ORDER BY entry.value ->> 'state_key'
  ON CONFLICT (organization_id, state_key) DO UPDATE
    SET data = EXCLUDED.data,
        updated_at = EXCLUDED.updated_at;
END;
$function$;

-- Compatibility bridge for clients deployed before the tenant-aware RPC
-- contract. It never guesses between organizations: a legacy call is accepted
-- only when the signed-in user has exactly one organization they can manage.
CREATE OR REPLACE FUNCTION private.current_legacy_org_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_organization_count integer;
  v_organization_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required for legacy compatibility calls'
      USING ERRCODE = '42501';
  END IF;

  SELECT count(DISTINCT membership.organization_id),
         min(membership.organization_id::text)::uuid
    INTO v_organization_count, v_organization_id
  FROM public.organization_members AS membership
  WHERE membership.user_id = auth.uid()
    AND private.can_manage_org(membership.organization_id);

  IF v_organization_count <> 1 OR v_organization_id IS NULL THEN
    RAISE EXCEPTION 'Legacy compatibility requires exactly one manageable organization; use the tenant-aware RPC'
      USING ERRCODE = '42501';
  END IF;

  RETURN v_organization_id;
END;
$function$;

GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON FUNCTION private.current_legacy_org_id() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION private.current_legacy_org_id() TO authenticated;

-- Keep the historical signatures temporarily. They derive the tenant only
-- from the authenticated database membership and delegate to the canonical,
-- organization-scoped implementations above.
CREATE OR REPLACE FUNCTION public.persist_app_shared_state_batch(
  p_entries jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
BEGIN
  PERFORM public.persist_app_shared_state_batch(
    private.current_legacy_org_id(),
    p_entries
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_tournament_transaction(
  p_tournament_id text,
  p_entries jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
BEGIN
  PERFORM public.create_tournament_transaction(
    private.current_legacy_org_id(),
    p_tournament_id,
    p_entries
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.persist_app_shared_state_batch(jsonb) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.persist_app_shared_state_batch(jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.create_tournament_transaction(text, jsonb) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_tournament_transaction(text, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.persist_app_shared_state_batch(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.persist_app_shared_state_batch(uuid, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.create_tournament_transaction(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_tournament_transaction(uuid, text, jsonb) TO authenticated;

  );
  IF v_tournament_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT shared.data
    INTO v_state
  FROM public.app_shared_state AS shared
  WHERE shared.organization_id = NEW.organization_id
    AND shared.state_key = 'pilot_tournament_state_' || v_tournament_id
  FOR UPDATE;
  v_state_exists := FOUND;
  v_state_final := v_state_exists AND upper(COALESCE(
    NULLIF(v_state ->> 'phase', ''),
    NULLIF(v_state ->> 'status', ''),
    NULLIF(v_state -> 'tournament' ->> 'status', ''),
    ''
  )) IN ('FINALIZADO', 'FINISHED', 'COMPLETED');

  IF v_state_final THEN
    RAISE EXCEPTION 'Finalized tournaments are immutable'
      USING ERRCODE = '55000';
  END IF;

  -- Also honor the canonical status when a client or future workflow marks
  -- the tournament FINISHED/CANCELLED before its legacy state snapshot changes.
  SELECT tournament.status::text
    INTO v_tournament_status
  FROM public.tournaments AS tournament
  WHERE tournament.id = v_tournament_id::uuid
    AND tournament.organization_id = NEW.organization_id;

  IF v_tournament_status IN ('FINISHED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Finished or cancelled tournaments are immutable'
      USING ERRCODE = '55000';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.app_shared_state AS archive
    WHERE archive.organization_id = NEW.organization_id
      AND archive.state_key = 'pilot_tournament_archive_' || v_tournament_id
  ) INTO v_archive_exists;

  IF v_archive_exists THEN
    v_new_state_final := upper(COALESCE(
      NULLIF(NEW.data ->> 'phase', ''),
      NULLIF(NEW.data ->> 'status', ''),
      NULLIF(NEW.data -> 'tournament' ->> 'status', ''),
      ''
    )) IN ('FINALIZADO', 'FINISHED', 'COMPLETED');

    -- The normal finalization batch writes the schedule, then the immutable
    -- archive, then the state row. Permit only that one-way transition.
    IF NOT (
      TG_OP = 'UPDATE'
      AND NEW.state_key = 'pilot_tournament_state_' || v_tournament_id
      AND v_new_state_final
    ) THEN
      RAISE EXCEPTION 'Archived tournaments are immutable'
        USING ERRCODE = '55000';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.prevent_finalized_tournament_mutation() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS prevent_finalized_tournament_state_mutation ON public.app_shared_state;
CREATE TRIGGER prevent_finalized_tournament_state_mutation
  BEFORE INSERT OR UPDATE ON public.app_shared_state
  FOR EACH ROW EXECUTE FUNCTION private.prevent_finalized_tournament_mutation();

DROP TRIGGER IF EXISTS prevent_finalized_tournament_row_mutation ON public.tournaments;
CREATE TRIGGER prevent_finalized_tournament_row_mutation
  BEFORE UPDATE OR DELETE ON public.tournaments
  FOR EACH ROW EXECUTE FUNCTION private.prevent_finalized_tournament_mutation();

CREATE OR REPLACE FUNCTION public.create_tournament_transaction(
  p_organization_id uuid,
  p_tournament_id text,
  p_entries jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
DECLARE
  v_tournament_uuid uuid;
  v_expected_keys text[];
  v_config jsonb;
  v_name text;
  v_slug text;
  v_format public.tournament_format;
  v_persisted_tournament_id uuid;
  v_existing_organization_id uuid;
  v_existing_status text;
  v_existing_tournament_state jsonb;
  v_has_tournament_archive boolean := false;
BEGIN
  IF p_organization_id IS NULL OR NOT private.can_manage_org(p_organization_id) THEN
    RAISE EXCEPTION 'Organization management permission is required'
      USING ERRCODE = '42501';
  END IF;
  IF p_tournament_id IS NULL
     OR p_tournament_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'A valid UUID tournament ID is required'
      USING ERRCODE = '22023';
  END IF;
  v_tournament_uuid := p_tournament_id::uuid;

  v_expected_keys := ARRAY[
    'pilot_fixture_' || p_tournament_id,
    'pilot_results_' || p_tournament_id,
    'pilot_schedule_' || p_tournament_id,
    'pilot_knockout_' || p_tournament_id,
    'pilot_padeliq_' || p_tournament_id,
    'pilot_pairs_' || p_tournament_id,
    'pilot_tournament_state_' || p_tournament_id,
    'club_info',
    'active_tournament',
    'pilot_tournament_list'
  ];

  IF jsonb_typeof(p_entries) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Tournament creation payload must be a JSON array'
      USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_entries) <> 10 THEN
    RAISE EXCEPTION 'Tournament creation requires exactly 10 state entries'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE jsonb_typeof(entry.value) IS DISTINCT FROM 'object'
       OR COALESCE(entry.value ->> 'state_key', '') = ''
       OR jsonb_typeof(entry.value -> 'data') IS DISTINCT FROM 'object'
       OR NOT ((entry.value ->> 'state_key') = ANY(v_expected_keys))
  ) THEN
    RAISE EXCEPTION 'Tournament creation contains an unexpected key or payload'
      USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(DISTINCT entry.value ->> 'state_key')
      FROM jsonb_array_elements(p_entries) AS entry(value)) <> 10 THEN
    RAISE EXCEPTION 'Tournament creation has missing or duplicate state entries'
      USING ERRCODE = '22023';
  END IF;

  SELECT entry.value -> 'data' INTO v_config
  FROM jsonb_array_elements(p_entries) AS entry(value)
  WHERE entry.value ->> 'state_key' = 'active_tournament';
  IF COALESCE(v_config ->> 'id', v_config ->> 'createdAt') IS DISTINCT FROM p_tournament_id THEN
    RAISE EXCEPTION 'Active tournament does not match the requested tournament ID'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' = ANY(ARRAY[
      'pilot_fixture_' || p_tournament_id,
      'pilot_results_' || p_tournament_id,
      'pilot_schedule_' || p_tournament_id,
      'pilot_knockout_' || p_tournament_id,
      'pilot_padeliq_' || p_tournament_id,
      'pilot_pairs_' || p_tournament_id,
      'pilot_tournament_state_' || p_tournament_id
    ])
    AND entry.value -> 'data' ->> 'tournamentId' IS DISTINCT FROM p_tournament_id
  ) THEN
    RAISE EXCEPTION 'Scoped tournament state does not match the requested tournament ID'
      USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' = 'pilot_tournament_list'
      AND jsonb_typeof(entry.value -> 'data' -> 'tournaments') = 'array'
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(entry.value -> 'data' -> 'tournaments') AS item(value)
        WHERE item.value ->> 'id' = p_tournament_id
      )
  ) THEN
    RAISE EXCEPTION 'Tournament registry must include the new tournament'
      USING ERRCODE = '22023';
  END IF;

  v_name := COALESCE(
    NULLIF(btrim(v_config ->> 'tournamentName'), ''),
    NULLIF(btrim(v_config ->> 'name'), ''),
    NULLIF(concat_ws(' · ',
      NULLIF(btrim(v_config ->> 'clubName'), ''),
      NULLIF(btrim(v_config ->> 'type'), ''),
      NULLIF(btrim(v_config ->> 'category'), ''),
      CASE WHEN v_config ->> 'suma' IS NOT NULL THEN 'SUMA ' || (v_config ->> 'suma') END
    ), ''),
    'Torneo ' || left(p_tournament_id, 8)
  );
  v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'))
            || '-' || left(replace(p_tournament_id, '-', ''), 8);
  v_format := CASE upper(COALESCE(v_config ->> 'type', 'AMERICANO'))
    WHEN 'CAP' THEN 'TRADITIONAL_DRAW'::public.tournament_format
    ELSE 'AMERICANO'::public.tournament_format
  END;

  INSERT INTO public.tournaments (
    id, organization_id, name, slug, format, status, settings, created_by
  ) VALUES (
    v_tournament_uuid, p_organization_id, v_name, v_slug, v_format, 'DRAFT',
    jsonb_build_object(
      'legacyType', v_config ->> 'type',
      'category', v_config ->> 'category',
      'gender', v_config ->> 'gender',
      'suma', v_config ->> 'suma',
      'courts', v_config ->> 'courts'
    ),
    auth.uid()
  )
  ON CONFLICT (id) DO UPDATE
    SET name = EXCLUDED.name,
        settings = EXCLUDED.settings,
        updated_at = now()
    WHERE public.tournaments.organization_id = p_organization_id
      AND public.tournaments.status = 'DRAFT'
  RETURNING id INTO v_persisted_tournament_id;

  -- A conflict that did not update is never treated as a successful retry.
  -- Re-read under a row lock to distinguish a foreign tenant from a
  -- tournament that has already left DRAFT. The ON CONFLICT predicate above
  -- is the actual concurrency-safe guard: a concurrent finalization wins.
  IF v_persisted_tournament_id IS DISTINCT FROM v_tournament_uuid THEN
    SELECT tournament.organization_id, tournament.status
      INTO v_existing_organization_id, v_existing_status
    FROM public.tournaments AS tournament
    WHERE tournament.id = v_tournament_uuid
    FOR UPDATE;

    IF NOT FOUND OR v_existing_organization_id IS DISTINCT FROM p_organization_id THEN
      RAISE EXCEPTION 'Tournament ID is already owned by another organization or is not accessible'
        USING ERRCODE = '42501';
    END IF;

    IF v_existing_status IS DISTINCT FROM 'DRAFT' THEN
      RAISE EXCEPTION 'Only DRAFT tournaments can be updated through the creation transaction'
        USING ERRCODE = '55000';
    END IF;

    RAISE EXCEPTION 'Tournament could not be updated; retry the operation'
      USING ERRCODE = '40001';
  END IF;

  -- The legacy application records finalization in tenant-scoped shared state
  -- and an archive row; it does not reliably update tournaments.status.
  -- Lock the current state row so a concurrent finalization cannot race this
  -- update. The archive check covers older records whose state snapshot differs.
  SELECT shared.data
    INTO v_existing_tournament_state
  FROM public.app_shared_state AS shared
  WHERE shared.organization_id = p_organization_id
    AND shared.state_key = 'pilot_tournament_state_' || p_tournament_id
  FOR UPDATE;

  IF FOUND AND upper(COALESCE(
    NULLIF(v_existing_tournament_state ->> 'phase', ''),
    NULLIF(v_existing_tournament_state ->> 'status', ''),
    NULLIF(v_existing_tournament_state -> 'tournament' ->> 'status', ''),
    ''
  )) IN ('FINALIZADO', 'FINISHED', 'COMPLETED') THEN
    RAISE EXCEPTION 'Finalized tournaments are immutable'
      USING ERRCODE = '55000';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.app_shared_state AS archive
    WHERE archive.organization_id = p_organization_id
      AND archive.state_key = 'pilot_tournament_archive_' || p_tournament_id
  ) INTO v_has_tournament_archive;

  IF v_has_tournament_archive THEN
    RAISE EXCEPTION 'Archived tournaments are immutable'
      USING ERRCODE = '55000';
  END IF;

  INSERT INTO public.app_shared_state (organization_id, state_key, data, updated_at)
  SELECT p_organization_id,
         entry.value ->> 'state_key',
         entry.value -> 'data',
         COALESCE(NULLIF(entry.value ->> 'updated_at', '')::timestamptz, now())
  FROM jsonb_array_elements(p_entries) AS entry(value)
  ORDER BY entry.value ->> 'state_key'
  ON CONFLICT (organization_id, state_key) DO UPDATE
    SET data = EXCLUDED.data,
        updated_at = EXCLUDED.updated_at;
END;
$function$;

-- Compatibility bridge for clients deployed before the tenant-aware RPC
-- contract. It never guesses between organizations: a legacy call is accepted
-- only when the signed-in user has exactly one organization they can manage.
CREATE OR REPLACE FUNCTION private.current_legacy_org_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_organization_count integer;
  v_organization_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required for legacy compatibility calls'
      USING ERRCODE = '42501';
  END IF;

  SELECT count(DISTINCT membership.organization_id),
         min(membership.organization_id::text)::uuid
    INTO v_organization_count, v_organization_id
  FROM public.organization_members AS membership
  WHERE membership.user_id = auth.uid()
    AND private.can_manage_org(membership.organization_id);

  IF v_organization_count <> 1 OR v_organization_id IS NULL THEN
    RAISE EXCEPTION 'Legacy compatibility requires exactly one manageable organization; use the tenant-aware RPC'
      USING ERRCODE = '42501';
  END IF;

  RETURN v_organization_id;
END;
$function$;

GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON FUNCTION private.current_legacy_org_id() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION private.current_legacy_org_id() TO authenticated;

-- Keep the historical signatures temporarily. They derive the tenant only
-- from the authenticated database membership and delegate to the canonical,
-- organization-scoped implementations above.
CREATE OR REPLACE FUNCTION public.persist_app_shared_state_batch(
  p_entries jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
BEGIN
  PERFORM public.persist_app_shared_state_batch(
    private.current_legacy_org_id(),
    p_entries
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_tournament_transaction(
  p_tournament_id text,
  p_entries jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
BEGIN
  PERFORM public.create_tournament_transaction(
    private.current_legacy_org_id(),
    p_tournament_id,
    p_entries
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.persist_app_shared_state_batch(jsonb) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.persist_app_shared_state_batch(jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.create_tournament_transaction(text, jsonb) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_tournament_transaction(text, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.persist_app_shared_state_batch(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.persist_app_shared_state_batch(uuid, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.create_tournament_transaction(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_tournament_transaction(uuid, text, jsonb) TO authenticated;
