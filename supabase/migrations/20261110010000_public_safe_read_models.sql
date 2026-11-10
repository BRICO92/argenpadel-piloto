-- Public read models for court availability and open matches.
-- These views deliberately expose allowlisted fields only. The source JSONB rows
-- remain private to the application and are not modified by this migration.
CREATE OR REPLACE VIEW public.public_court_availability
WITH (security_invoker = false) AS
SELECT
  slot.value ->> 'id' AS id,
  COALESCE(slot.value ->> 'date', '') AS date,
  COALESCE(slot.value ->> 'time', '') AS time,
  COALESCE(slot.value ->> 'court', '') AS court,
  CASE
    WHEN slot.value ->> 'duration' IN ('60', '90')
      THEN (slot.value ->> 'duration')::integer
    ELSE 60
  END AS duration,
  slot.value ->> 'status' AS status
FROM public.app_shared_state AS shared
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(shared.data -> 'slots') = 'array' THEN shared.data -> 'slots'
    ELSE '[]'::jsonb
  END
) AS slot(value)
WHERE shared.state_key = 'court_slots'
  AND NULLIF(slot.value ->> 'id', '') IS NOT NULL
  AND slot.value ->> 'status' IN ('LIBRE', 'RESERVADA');

CREATE OR REPLACE VIEW public.public_open_matches
WITH (security_invoker = false) AS
SELECT
  match.value ->> 'id' AS id,
  COALESCE(match.value ->> 'date', '') AS date,
  COALESCE(match.value ->> 'time', '') AS time,
  COALESCE(match.value ->> 'court', '') AS court,
  COALESCE(match.value ->> 'level', '') AS level,
  COALESCE(match.value ->> 'club', '') AS club,
  CASE
    WHEN jsonb_typeof(match.value -> 'players') = 'array'
      THEN jsonb_array_length(match.value -> 'players')
    ELSE 0
  END AS player_count,
  CASE
    WHEN COALESCE(match.value ->> 'spots', '') ~ '^[0-9]+$'
      THEN LEAST((match.value ->> 'spots')::integer, 4)
    ELSE 0
  END AS spots,
  match.value ->> 'status' AS status,
  CASE
    WHEN match.value ->> 'duration' IN ('60', '90')
      THEN (match.value ->> 'duration')::integer
    ELSE 60
  END AS duration
FROM public.app_shared_state AS shared
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(shared.data -> 'matches') = 'array' THEN shared.data -> 'matches'
    ELSE '[]'::jsonb
  END
) AS match(value)
WHERE shared.state_key = 'open_matches'
  AND NULLIF(match.value ->> 'id', '') IS NOT NULL
  AND match.value ->> 'status' IN ('ABIERTO', 'COMPLETO');

-- PostgreSQL views execute with the view owner's privileges (not the caller's
-- RLS policies). The projections above are therefore the security boundary.
GRANT SELECT ON public.public_court_availability TO anon, authenticated;
GRANT SELECT ON public.public_open_matches TO anon, authenticated;
