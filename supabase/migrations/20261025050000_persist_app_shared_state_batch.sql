-- Transactionally persist related tournament state rows. The function runs
-- with the caller's privileges (SECURITY INVOKER), so app_shared_state RLS
-- remains the authorization boundary; only authenticated admins can write.
CREATE OR REPLACE FUNCTION public.persist_app_shared_state_batch(p_entries jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
SET row_security = on
AS $function$
DECLARE
  v_tournament_id text;
BEGIN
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
    SELECT 1
    FROM jsonb_array_elements(p_entries) AS entry(value)
    GROUP BY entry.value ->> 'state_key'
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Shared-state batch contains duplicate keys'
      USING ERRCODE = '22023';
  END IF;

  SELECT min(regexp_replace(entry.value ->> 'state_key',
                            '^pilot_(fixture|results|schedule|tournament_state|tournament_archive)_',
                            ''))
    INTO v_tournament_id
  FROM jsonb_array_elements(p_entries) AS entry(value)
  WHERE entry.value ->> 'state_key' <> 'active_tournament';

  IF v_tournament_id IS NULL OR v_tournament_id = '' OR EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' <> 'active_tournament'
      AND regexp_replace(entry.value ->> 'state_key',
                         '^pilot_(fixture|results|schedule|tournament_state|tournament_archive)_',
                         '') IS DISTINCT FROM v_tournament_id
  ) THEN
    RAISE EXCEPTION 'Shared-state batch must belong to exactly one tournament'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_entries) AS entry(value)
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

  INSERT INTO public.app_shared_state (state_key, data, updated_at)
  SELECT
    entry.value ->> 'state_key',
    entry.value -> 'data',
    COALESCE(NULLIF(entry.value ->> 'updated_at', '')::timestamptz, now())
  FROM jsonb_array_elements(p_entries) AS entry(value)
  ORDER BY entry.value ->> 'state_key'
  ON CONFLICT (state_key) DO UPDATE
    SET data = EXCLUDED.data,
        updated_at = EXCLUDED.updated_at;
END;
$function$;

REVOKE ALL ON FUNCTION public.persist_app_shared_state_batch(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.persist_app_shared_state_batch(jsonb) TO authenticated;
