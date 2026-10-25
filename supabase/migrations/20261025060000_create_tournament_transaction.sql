-- Atomically initialize a tournament and publish it as the active tournament.
-- The caller's privileges and app_shared_state RLS remain the authorization
-- boundary; only authenticated users carrying app_metadata.role = 'admin'
-- can write these rows.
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
DECLARE
  v_expected_keys text[] := ARRAY[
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
BEGIN
  IF p_tournament_id IS NULL OR btrim(p_tournament_id) = '' THEN
    RAISE EXCEPTION 'A tournament ID is required'
      USING ERRCODE = '22023';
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
    SELECT 1
    FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE jsonb_typeof(entry.value) IS DISTINCT FROM 'object'
       OR COALESCE(entry.value ->> 'state_key', '') = ''
       OR jsonb_typeof(entry.value -> 'data') IS DISTINCT FROM 'object'
       OR NOT ((entry.value ->> 'state_key') = ANY(v_expected_keys))
  ) THEN
    RAISE EXCEPTION 'Tournament creation contains an unexpected key or payload'
      USING ERRCODE = '22023';
  END IF;

  IF (SELECT count(DISTINCT entry.value ->> 'state_key')
      FROM jsonb_array_elements(p_entries) AS entry(value)) <> 10
     OR EXISTS (
       SELECT 1
       FROM unnest(v_expected_keys) AS expected(state_key)
       WHERE NOT EXISTS (
         SELECT 1
         FROM jsonb_array_elements(p_entries) AS entry(value)
         WHERE entry.value ->> 'state_key' = expected.state_key
       )
     ) THEN
    RAISE EXCEPTION 'Tournament creation is missing a required state entry or has duplicate keys'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_entries) AS entry(value)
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

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' = 'active_tournament'
      AND COALESCE(entry.value -> 'data' ->> 'id',
                   entry.value -> 'data' ->> 'createdAt') IS DISTINCT FROM p_tournament_id
  ) THEN
    RAISE EXCEPTION 'Active tournament does not match the requested tournament ID'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_entries) AS entry(value)
    WHERE entry.value ->> 'state_key' = 'pilot_tournament_list'
      AND jsonb_typeof(entry.value -> 'data' -> 'tournaments') = 'array'
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(entry.value -> 'data' -> 'tournaments') AS item(value)
        WHERE item.value ->> 'id' = p_tournament_id
      )
  ) THEN
    RAISE EXCEPTION 'Tournament registry must include the new tournament'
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

REVOKE ALL ON FUNCTION public.create_tournament_transaction(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_tournament_transaction(text, jsonb) TO authenticated;
