-- Public read models for court availability, open matches and finalized tournaments.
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
  open_match.value ->> 'id' AS id,
  COALESCE(open_match.value ->> 'date', '') AS date,
  COALESCE(open_match.value ->> 'time', '') AS time,
  COALESCE(open_match.value ->> 'court', '') AS court,
  COALESCE(open_match.value ->> 'level', '') AS level,
  COALESCE(open_match.value ->> 'club', '') AS club,
  CASE
    WHEN jsonb_typeof(open_match.value -> 'players') = 'array'
      THEN jsonb_array_length(open_match.value -> 'players')
    ELSE 0
  END AS player_count,
  CASE
    WHEN COALESCE(open_match.value ->> 'spots', '') ~ '^[0-9]+$'
      THEN LEAST((open_match.value ->> 'spots')::integer, 4)
    ELSE 0
  END AS spots,
  open_match.value ->> 'status' AS status,
  CASE
    WHEN open_match.value ->> 'duration' IN ('60', '90')
      THEN (open_match.value ->> 'duration')::integer
    ELSE 60
  END AS duration
FROM public.app_shared_state AS shared
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(shared.data -> 'matches') = 'array' THEN shared.data -> 'matches'
    ELSE '[]'::jsonb
  END
) AS open_match(value)
WHERE shared.state_key = 'open_matches'
  AND NULLIF(open_match.value ->> 'id', '') IS NOT NULL
  AND open_match.value ->> 'status' IN ('ABIERTO', 'COMPLETO');

CREATE OR REPLACE VIEW public.public_tournament_archives
WITH (security_invoker = false) AS
SELECT
  archive.data ->> 'id' AS id,
  COALESCE(
    NULLIF(archive.data ->> 'name', ''),
    NULLIF(archive.data -> 'config' ->> 'tournamentName', ''),
    'Torneo'
  ) AS name,
  archive.data ->> 'finalizedAt' AS finalized_at,
  jsonb_build_object(
    'tournamentName', archive.data -> 'config' ->> 'tournamentName',
    'category', archive.data -> 'config' ->> 'category',
    'gender', archive.data -> 'config' ->> 'gender',
    'type', archive.data -> 'config' ->> 'type',
    'date', archive.data -> 'config' ->> 'date',
    'city', archive.data -> 'config' ->> 'city',
    'clubName', archive.data -> 'config' ->> 'clubName'
  ) AS config,
  CASE
    WHEN jsonb_typeof(archive.data -> 'champion') = 'object'
      THEN jsonb_build_object('name', archive.data -> 'champion' ->> 'name')
    ELSE NULL
  END AS champion,
  jsonb_build_object(
    'pairs',
    COALESCE(pair_projection.pairs, '[]'::jsonb)
  ) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(knockout_projection.match_count, 0) AS knockout_match_count
FROM public.app_shared_state AS archive
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', pair.value -> 'id',
      'name', pair.value ->> 'name',
      'a', pair.value -> 'a',
      'b', pair.value -> 'b',
      'playerIds', pair.value -> 'playerIds'
    ) ORDER BY pair.ordinality
  ) AS pairs
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(archive.data -> 'fixture' -> 'pairs') = 'array'
        THEN archive.data -> 'fixture' -> 'pairs'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS pair(value, ordinality)
) AS pair_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', result.value -> 'id',
      'pairA', result.value -> 'pairA',
      'pairB', result.value -> 'pairB',
      'scoreA', result.value -> 'scoreA',
      'scoreB', result.value -> 'scoreB',
      'tbA', result.value -> 'tbA',
      'tbB', result.value -> 'tbB',
      'status', result.value ->> 'status',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(archive.data -> 'results') = 'array'
        THEN archive.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT count(*) AS match_count
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(archive.data -> 'knockout' -> 'rounds') = 'array'
        THEN archive.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) AS round(value)
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(round.value) = 'array' THEN round.value
      ELSE '[]'::jsonb
    END
  ) AS knockout_match(value)
  WHERE NULLIF(knockout_match.value ->> 'winner', '') IS NOT NULL
) AS knockout_projection ON true
WHERE left(archive.state_key, length('pilot_tournament_archive_')) = 'pilot_tournament_archive_'
  AND NULLIF(archive.data ->> 'id', '') IS NOT NULL
  AND substring(archive.state_key FROM length('pilot_tournament_archive_') + 1) = archive.data ->> 'id'
  AND (
    upper(COALESCE(archive.data ->> 'phase', '')) = 'FINALIZADO'
    OR NULLIF(archive.data ->> 'finalizedAt', '') IS NOT NULL
  );

-- PostgreSQL views execute with the view owner's privileges (not the caller's
-- RLS policies). The projections above are therefore the security boundary.
GRANT SELECT ON public.public_court_availability TO anon, authenticated;
GRANT SELECT ON public.public_open_matches TO anon, authenticated;
GRANT SELECT ON public.public_tournament_archives TO anon, authenticated;
