-- Tenant-aware replacements for the shared-state transaction RPCs.
-- These functions never trust a browser-supplied role; organization membership
-- is checked against the database through private.can_manage_org().
DROP FUNCTION IF EXISTS public.persist_app_shared_state_batch(jsonb);
DROP FUNCTION IF EXISTS public.create_tournament_transaction(text, jsonb);

CREATE FUNCTION public.persist_app_shared_state_batch(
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
BEGIN
  IF p_organization_id IS NULL
     OR NOT (SELECT private.can_manage_org(p_organization_id)) THEN
    RAISE EXCEPTION 'Organization access denied' USING ERRCODE = '42501';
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
         OR (entry.value ->> 'state_key') ~ '^pilot_(fixture|results|schedule|tournament_state|tournament_archive)_.+$'
       )
  ) THEN
    RAISE EXCEPTION 'Shared-state batch contains an invalid key or payload'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    GROUP BY entry.value ->> 'state_key'
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Shared-state batch contains duplicate keys'
      USING ERRCODE = '22023';
  END IF;

  SELECT min(regexp_replace(entry.value ->> 'state_key',
    '^pilot_(fixture|results|schedule|tournament_state|tournament_archive)_', ''))
  INTO v_tournament_id
  FROM jsonb_array_elements(p_entries) AS entry(value)
  WHERE entry.value ->> 'state_key' <> 'active_tournament';

  IF v_tournament_id IS NULL OR v_tournament_id = '' OR EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' <> 'active_tournament'
      AND regexp_replace(entry.value ->> 'state_key',
        '^pilot_(fixture|results|schedule|tournament_state|tournament_archive)_', '')
        IS DISTINCT FROM v_tournament_id
  ) THEN
    RAISE EXCEPTION 'Shared-state batch must belong to exactly one tournament'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE CASE
      WHEN (entry.value ->> 'state_key') LIKE 'pilot_tournament_archive_%'
        THEN entry.value -> 'data' ->> 'id' IS DISTINCT FROM v_tournament_id
      WHEN entry.value ->> 'state_key' = 'active_tournament'
        THEN COALESCE(entry.value -> 'data' ->> 'id',
                      entry.value -> 'data' ->> 'createdAt') IS DISTINCT FROM v_tournament_id
      ELSE entry.value -> 'data' ->> 'tournamentId' IS DISTINCT FROM v_tournament_id
    END
  ) THEN
    RAISE EXCEPTION 'Shared-state payload tournamentId does not match its key'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.app_shared_state (organization_id, state_key, data, updated_at)
  SELECT p_organization_id, entry.value ->> 'state_key', entry.value -> 'data',
    COALESCE(NULLIF(entry.value ->> 'updated_at', '')::timestamptz, now())
  FROM jsonb_array_elements(p_entries) AS entry(value)
  ORDER BY entry.value ->> 'state_key'
  ON CONFLICT (organization_id, state_key) DO UPDATE
    SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;
END;
$function$;

CREATE FUNCTION public.create_tournament_transaction(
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
  v_expected_keys text[] := ARRAY[
    'pilot_fixture_' || p_tournament_id,
    'pilot_results_' || p_tournament_id,
    'pilot_schedule_' || p_tournament_id,
    'pilot_knockout_' || p_tournament_id,
    'pilot_padeliq_' || p_tournament_id,
    'pilot_pairs_' || p_tournament_id,
    'pilot_tournament_state_' || p_tournament_id,
    'club_info', 'active_tournament', 'pilot_tournament_list'
  ];
BEGIN
  IF p_organization_id IS NULL
     OR NOT (SELECT private.can_manage_org(p_organization_id)) THEN
    RAISE EXCEPTION 'Organization access denied' USING ERRCODE = '42501';
  END IF;
  IF p_tournament_id IS NULL OR btrim(p_tournament_id) = '' THEN
    RAISE EXCEPTION 'A tournament ID is required' USING ERRCODE = '22023';
  END IF;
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
  ) OR (SELECT count(DISTINCT entry.value ->> 'state_key')
        FROM jsonb_array_elements(p_entries) AS entry(value)) <> 10 THEN
    RAISE EXCEPTION 'Tournament creation contains an unexpected, missing, or duplicate entry'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' LIKE 'pilot_%'
      AND entry.value -> 'data' ->> 'tournamentId' IS DISTINCT FROM p_tournament_id
      AND entry.value ->> 'state_key' NOT IN ('pilot_tournament_list')
  ) THEN
    RAISE EXCEPTION 'Scoped tournament state does not match the requested tournament ID'
      USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' = 'active_tournament'
      AND COALESCE(entry.value -> 'data' ->> 'id',
                   entry.value -> 'data' ->> 'createdAt') = p_tournament_id
  ) OR NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' = 'pilot_tournament_list'
      AND jsonb_typeof(entry.value -> 'data' -> 'tournaments') = 'array'
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(entry.value -> 'data' -> 'tournaments') AS item(value)
        WHERE item.value ->> 'id' = p_tournament_id
      )
  ) THEN
    RAISE EXCEPTION 'Active tournament and registry must include the new tournament'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.app_shared_state (organization_id, state_key, data, updated_at)
  SELECT p_organization_id, entry.value ->> 'state_key', entry.value -> 'data',
    COALESCE(NULLIF(entry.value ->> 'updated_at', '')::timestamptz, now())
  FROM jsonb_array_elements(p_entries) AS entry(value)
  ORDER BY entry.value ->> 'state_key'
  ON CONFLICT (organization_id, state_key) DO UPDATE
    SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;
END;
$function$;

REVOKE ALL ON FUNCTION public.persist_app_shared_state_batch(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_tournament_transaction(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.persist_app_shared_state_batch(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_tournament_transaction(uuid, text, jsonb) TO authenticated;
