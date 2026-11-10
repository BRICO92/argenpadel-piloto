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
    WHEN COALESCE(open_match.value ->> 'spots', '') ~ '^[0-9]{1,2}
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

-- These views are deliberately not exposed yet. They are global projections over
-- the legacy shared-state table and must remain inaccessible until the tenant-aware
-- migration replaces them with organization-scoped read models.
REVOKE ALL ON public.public_court_availability FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_open_matches FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_tournament_archives FROM PUBLIC, anon, authenticated;


-- Public tournament read models. The source rows contain operational configuration,
-- snapshots and potentially personal data; only allowlisted sports fields are exposed.
CREATE OR REPLACE VIEW public.public_tournament_registry
WITH (security_invoker = false) AS
SELECT
  tournament.value ->> 'id' AS id,
  COALESCE(NULLIF(tournament.value ->> 'name', ''), 'Torneo') AS name,
  tournament.value ->> 'type' AS type,
  tournament.value ->> 'category' AS category,
  tournament.value ->> 'gender' AS gender,
  tournament.value ->> 'phase' AS phase,
  tournament.value ->> 'createdAt' AS created_at,
  CASE
    WHEN COALESCE(tournament.value ->> 'courts', '') ~ '^[0-9]{1,2}
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', schedule_item.value -> 'id',
      'date', schedule_item.value ->> 'date',
      'time', schedule_item.value ->> 'time',
      'court', schedule_item.value -> 'court',
      'a', schedule_item.value ->> 'a',
      'b', schedule_item.value ->> 'b',
      'aId', schedule_item.value -> 'aId',
      'bId', schedule_item.value -> 'bId',
      'status', schedule_item.value ->> 'status',
      'source', schedule_item.value ->> 'source',
      'duration', schedule_item.value ->> 'duration'
    ) ORDER BY schedule_item.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS schedule_item(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(knockout_item.value -> 'a') = 'object'
          THEN jsonb_build_object('id', knockout_item.value -> 'a' -> 'id', 'name', knockout_item.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(knockout_item.value -> 'b') = 'object'
          THEN jsonb_build_object('id', knockout_item.value -> 'b' -> 'id', 'name', knockout_item.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', knockout_item.value -> 'winner',
        'scoreA', knockout_item.value -> 'scoreA',
        'scoreB', knockout_item.value -> 'scoreB',
        'tbA', knockout_item.value -> 'tbA',
        'tbB', knockout_item.value -> 'tbB'
      ) ORDER BY knockout_item.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS knockout_item(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

REVOKE ALL ON public.public_tournament_registry FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_active_tournament FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_club_info FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_tournament_state FROM PUBLIC, anon, authenticated;

      THEN LEAST((tournament.value ->> 'courts')::integer, 32)
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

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


-- Public tournament read models. The source rows contain operational configuration,
-- snapshots and potentially personal data; only allowlisted sports fields are exposed.
CREATE OR REPLACE VIEW public.public_tournament_registry
WITH (security_invoker = false) AS
SELECT
  tournament.value ->> 'id' AS id,
  COALESCE(NULLIF(tournament.value ->> 'name', ''), 'Torneo') AS name,
  tournament.value ->> 'type' AS type,
  tournament.value ->> 'category' AS category,
  tournament.value ->> 'gender' AS gender,
  tournament.value ->> 'phase' AS phase,
  tournament.value ->> 'createdAt' AS created_at,
  CASE
    WHEN COALESCE(tournament.value ->> 'courts', '') ~ '^[0-9]{1,2}
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

      THEN LEAST((tournament.value ->> 'courts')::integer, 32)
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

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


-- Public tournament read models. The source rows contain operational configuration,
-- snapshots and potentially personal data; only allowlisted sports fields are exposed.
CREATE OR REPLACE VIEW public.public_tournament_registry
WITH (security_invoker = false) AS
SELECT
  tournament.value ->> 'id' AS id,
  COALESCE(NULLIF(tournament.value ->> 'name', ''), 'Torneo') AS name,
  tournament.value ->> 'type' AS type,
  tournament.value ->> 'category' AS category,
  tournament.value ->> 'gender' AS gender,
  tournament.value ->> 'phase' AS phase,
  tournament.value ->> 'createdAt' AS created_at,
  CASE
    WHEN COALESCE(tournament.value ->> 'courts', '') ~ '^[0-9]{1,2}
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', schedule_item.value -> 'id',
      'date', schedule_item.value ->> 'date',
      'time', schedule_item.value ->> 'time',
      'court', schedule_item.value -> 'court',
      'a', schedule_item.value ->> 'a',
      'b', schedule_item.value ->> 'b',
      'aId', schedule_item.value -> 'aId',
      'bId', schedule_item.value -> 'bId',
      'status', schedule_item.value ->> 'status',
      'source', schedule_item.value ->> 'source',
      'duration', schedule_item.value ->> 'duration'
    ) ORDER BY schedule_item.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS schedule_item(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(knockout_item.value -> 'a') = 'object'
          THEN jsonb_build_object('id', knockout_item.value -> 'a' -> 'id', 'name', knockout_item.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(knockout_item.value -> 'b') = 'object'
          THEN jsonb_build_object('id', knockout_item.value -> 'b' -> 'id', 'name', knockout_item.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', knockout_item.value -> 'winner',
        'scoreA', knockout_item.value -> 'scoreA',
        'scoreB', knockout_item.value -> 'scoreB',
        'tbA', knockout_item.value -> 'tbA',
        'tbB', knockout_item.value -> 'tbB'
      ) ORDER BY knockout_item.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS knockout_item(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

      THEN LEAST((tournament.value ->> 'courts')::integer, 32)
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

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


-- Public tournament read models. The source rows contain operational configuration,
-- snapshots and potentially personal data; only allowlisted sports fields are exposed.
CREATE OR REPLACE VIEW public.public_tournament_registry
WITH (security_invoker = false) AS
SELECT
  tournament.value ->> 'id' AS id,
  COALESCE(NULLIF(tournament.value ->> 'name', ''), 'Torneo') AS name,
  tournament.value ->> 'type' AS type,
  tournament.value ->> 'category' AS category,
  tournament.value ->> 'gender' AS gender,
  tournament.value ->> 'phase' AS phase,
  tournament.value ->> 'createdAt' AS created_at,
  CASE
    WHEN COALESCE(tournament.value ->> 'courts', '') ~ '^[0-9]{1,2}
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

      THEN LEAST((tournament.value ->> 'courts')::integer, 32)
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

      THEN LEAST((tournament.value ->> 'courts')::integer, 32)
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', schedule_item.value -> 'id',
      'date', schedule_item.value ->> 'date',
      'time', schedule_item.value ->> 'time',
      'court', schedule_item.value -> 'court',
      'a', schedule_item.value ->> 'a',
      'b', schedule_item.value ->> 'b',
      'aId', schedule_item.value -> 'aId',
      'bId', schedule_item.value -> 'bId',
      'status', schedule_item.value ->> 'status',
      'source', schedule_item.value ->> 'source',
      'duration', schedule_item.value ->> 'duration'
    ) ORDER BY schedule_item.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS schedule_item(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(knockout_item.value -> 'a') = 'object'
          THEN jsonb_build_object('id', knockout_item.value -> 'a' -> 'id', 'name', knockout_item.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(knockout_item.value -> 'b') = 'object'
          THEN jsonb_build_object('id', knockout_item.value -> 'b' -> 'id', 'name', knockout_item.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', knockout_item.value -> 'winner',
        'scoreA', knockout_item.value -> 'scoreA',
        'scoreB', knockout_item.value -> 'scoreB',
        'tbA', knockout_item.value -> 'tbA',
        'tbB', knockout_item.value -> 'tbB'
      ) ORDER BY knockout_item.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS knockout_item(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

      THEN LEAST((tournament.value ->> 'courts')::integer, 32)
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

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


-- Public tournament read models. The source rows contain operational configuration,
-- snapshots and potentially personal data; only allowlisted sports fields are exposed.
CREATE OR REPLACE VIEW public.public_tournament_registry
WITH (security_invoker = false) AS
SELECT
  tournament.value ->> 'id' AS id,
  COALESCE(NULLIF(tournament.value ->> 'name', ''), 'Torneo') AS name,
  tournament.value ->> 'type' AS type,
  tournament.value ->> 'category' AS category,
  tournament.value ->> 'gender' AS gender,
  tournament.value ->> 'phase' AS phase,
  tournament.value ->> 'createdAt' AS created_at,
  CASE
    WHEN COALESCE(tournament.value ->> 'courts', '') ~ '^[0-9]{1,2}
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

      THEN LEAST((tournament.value ->> 'courts')::integer, 32)
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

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


-- Public tournament read models. The source rows contain operational configuration,
-- snapshots and potentially personal data; only allowlisted sports fields are exposed.
CREATE OR REPLACE VIEW public.public_tournament_registry
WITH (security_invoker = false) AS
SELECT
  tournament.value ->> 'id' AS id,
  COALESCE(NULLIF(tournament.value ->> 'name', ''), 'Torneo') AS name,
  tournament.value ->> 'type' AS type,
  tournament.value ->> 'category' AS category,
  tournament.value ->> 'gender' AS gender,
  tournament.value ->> 'phase' AS phase,
  tournament.value ->> 'createdAt' AS created_at,
  CASE
    WHEN COALESCE(tournament.value ->> 'courts', '') ~ '^[0-9]{1,2}
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', schedule_item.value -> 'id',
      'date', schedule_item.value ->> 'date',
      'time', schedule_item.value ->> 'time',
      'court', schedule_item.value -> 'court',
      'a', schedule_item.value ->> 'a',
      'b', schedule_item.value ->> 'b',
      'aId', schedule_item.value -> 'aId',
      'bId', schedule_item.value -> 'bId',
      'status', schedule_item.value ->> 'status',
      'source', schedule_item.value ->> 'source',
      'duration', schedule_item.value ->> 'duration'
    ) ORDER BY schedule_item.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS schedule_item(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(knockout_item.value -> 'a') = 'object'
          THEN jsonb_build_object('id', knockout_item.value -> 'a' -> 'id', 'name', knockout_item.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(knockout_item.value -> 'b') = 'object'
          THEN jsonb_build_object('id', knockout_item.value -> 'b' -> 'id', 'name', knockout_item.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', knockout_item.value -> 'winner',
        'scoreA', knockout_item.value -> 'scoreA',
        'scoreB', knockout_item.value -> 'scoreB',
        'tbA', knockout_item.value -> 'tbA',
        'tbB', knockout_item.value -> 'tbB'
      ) ORDER BY knockout_item.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS knockout_item(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

      THEN LEAST((tournament.value ->> 'courts')::integer, 32)
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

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


-- Public tournament read models. The source rows contain operational configuration,
-- snapshots and potentially personal data; only allowlisted sports fields are exposed.
CREATE OR REPLACE VIEW public.public_tournament_registry
WITH (security_invoker = false) AS
SELECT
  tournament.value ->> 'id' AS id,
  COALESCE(NULLIF(tournament.value ->> 'name', ''), 'Torneo') AS name,
  tournament.value ->> 'type' AS type,
  tournament.value ->> 'category' AS category,
  tournament.value ->> 'gender' AS gender,
  tournament.value ->> 'phase' AS phase,
  tournament.value ->> 'createdAt' AS created_at,
  CASE
    WHEN COALESCE(tournament.value ->> 'courts', '') ~ '^[0-9]{1,2}
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;

      THEN LEAST((tournament.value ->> 'courts')::integer, 32)
    ELSE NULL
  END AS courts,
  jsonb_build_object(
    'id', tournament.value -> 'config' -> 'id',
    'tournamentName', tournament.value -> 'config' -> 'tournamentName',
    'clubName', tournament.value -> 'config' -> 'clubName',
    'type', tournament.value -> 'config' -> 'type',
    'category', tournament.value -> 'config' -> 'category',
    'gender', tournament.value -> 'config' -> 'gender',
    'date', tournament.value -> 'config' -> 'date',
    'city', tournament.value -> 'config' -> 'city',
    'americanoDuration', tournament.value -> 'config' -> 'americanoDuration',
    'courts', tournament.value -> 'config' -> 'courts'
  ) AS config
FROM public.app_shared_state AS registry
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL;

CREATE OR REPLACE VIEW public.public_active_tournament
WITH (security_invoker = false) AS
SELECT
  COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) AS tournament_id
FROM public.app_shared_state
WHERE state_key = 'active_tournament'
  AND COALESCE(NULLIF(data ->> 'id', ''), NULLIF(data ->> 'createdAt', '')) IS NOT NULL;

CREATE OR REPLACE VIEW public.public_club_info
WITH (security_invoker = false) AS
SELECT COALESCE(NULLIF(data ->> 'name', ''), 'Club') AS name
FROM public.app_shared_state
WHERE state_key = 'club_info';

CREATE OR REPLACE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  substring(shared.state_key FROM length('pilot_tournament_state_') + 1) AS tournament_id,
  COALESCE(shared.data ->> 'phase', '') AS phase,
  jsonb_build_object(
    'id', shared.data -> 'tournament' -> 'id',
    'name', shared.data -> 'tournament' -> 'name',
    'tournamentName', shared.data -> 'tournament' -> 'tournamentName',
    'club', shared.data -> 'tournament' -> 'club',
    'clubName', shared.data -> 'tournament' -> 'clubName',
    'type', shared.data -> 'tournament' -> 'type',
    'category', shared.data -> 'tournament' -> 'category',
    'gender', shared.data -> 'tournament' -> 'gender',
    'date', shared.data -> 'tournament' -> 'date',
    'city', shared.data -> 'tournament' -> 'city',
    'status', shared.data -> 'tournament' -> 'status',
    'duration', shared.data -> 'tournament' -> 'duration'
  ) AS tournament,
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(schedule_projection.schedule, '[]'::jsonb) AS schedule,
  jsonb_build_object(
    'rounds', COALESCE(knockout_projection.rounds, '[]'::jsonb),
    'champion', CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'champion') = 'object'
        THEN jsonb_build_object(
          'id', shared.data -> 'knockout' -> 'champion' -> 'id',
          'name', shared.data -> 'knockout' -> 'champion' ->> 'name'
        )
      ELSE NULL
    END,
    'closed', CASE
      WHEN lower(COALESCE(shared.data -> 'knockout' ->> 'closed', '')) IN ('true', 't', '1', 'yes', 'on')
        THEN true
      ELSE false
    END
  ) AS knockout
FROM public.app_shared_state AS shared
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
      WHEN jsonb_typeof(shared.data -> 'fixture' -> 'pairs') = 'array'
        THEN shared.data -> 'fixture' -> 'pairs'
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
      'stage', result.value -> 'stage',
      'knockout', result.value -> 'knockout',
      'date', result.value ->> 'date'
    ) ORDER BY result.ordinality
  ) AS results
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'results') = 'array'
        THEN shared.data -> 'results'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', match.value -> 'id',
      'date', match.value ->> 'date',
      'time', match.value ->> 'time',
      'court', match.value -> 'court',
      'a', match.value ->> 'a',
      'b', match.value ->> 'b',
      'aId', match.value -> 'aId',
      'bId', match.value -> 'bId',
      'status', match.value ->> 'status',
      'source', match.value ->> 'source',
      'duration', match.value ->> 'duration'
    ) ORDER BY match.ordinality
  ) AS schedule
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'schedule') = 'array'
        THEN shared.data -> 'schedule'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS match(value, ordinality)
) AS schedule_projection ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(round_projection.matches ORDER BY round_row.ordinality) AS rounds
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(shared.data -> 'knockout' -> 'rounds') = 'array'
        THEN shared.data -> 'knockout' -> 'rounds'
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS round_row(value, ordinality)
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'a', CASE WHEN jsonb_typeof(match.value -> 'a') = 'object'
          THEN jsonb_build_object('id', match.value -> 'a' -> 'id', 'name', match.value -> 'a' ->> 'name')
          ELSE NULL END,
        'b', CASE WHEN jsonb_typeof(match.value -> 'b') = 'object'
          THEN jsonb_build_object('id', match.value -> 'b' -> 'id', 'name', match.value -> 'b' ->> 'name')
          ELSE NULL END,
        'winner', match.value -> 'winner',
        'scoreA', match.value -> 'scoreA',
        'scoreB', match.value -> 'scoreB',
        'tbA', match.value -> 'tbA',
        'tbB', match.value -> 'tbB'
      ) ORDER BY match.ordinality
    ), '[]'::jsonb) AS matches
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(round_row.value) = 'array'
        THEN round_row.value ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS match(value, ordinality)
  ) AS round_projection
) AS knockout_projection ON true
WHERE left(shared.state_key, length('pilot_tournament_state_')) = 'pilot_tournament_state_'
  AND length(shared.state_key) > length('pilot_tournament_state_')
  AND COALESCE(shared.data ->> 'tournamentId', substring(shared.state_key FROM length('pilot_tournament_state_') + 1))
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1);

GRANT SELECT ON public.public_tournament_registry TO anon, authenticated;
GRANT SELECT ON public.public_active_tournament TO anon, authenticated;
GRANT SELECT ON public.public_club_info TO anon, authenticated;
GRANT SELECT ON public.public_tournament_state TO anon, authenticated;
