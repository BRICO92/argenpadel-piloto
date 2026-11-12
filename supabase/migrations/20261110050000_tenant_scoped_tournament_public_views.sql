-- Replace remaining global tournament read models with tenant-aware public projections.
-- These views publish only explicitly allowlisted tournament data and stay closed
-- until the cloud publication and membership flows are enabled in a later phase.

DO $legacy_tournament_views$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relname = 'public_tournament_registry' AND c.relkind = 'v') THEN
    EXECUTE 'ALTER VIEW public.public_tournament_registry RENAME TO public_tournament_registry_legacy_unscoped';
    EXECUTE 'REVOKE ALL ON public.public_tournament_registry_legacy_unscoped FROM PUBLIC, anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relname = 'public_tournament_state' AND c.relkind = 'v') THEN
    EXECUTE 'ALTER VIEW public.public_tournament_state RENAME TO public_tournament_state_legacy_unscoped';
    EXECUTE 'REVOKE ALL ON public.public_tournament_state_legacy_unscoped FROM PUBLIC, anon, authenticated';
  END IF;
  IF to_regclass('public.public_active_tournament') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON public.public_active_tournament FROM PUBLIC, anon, authenticated';
  END IF;
  IF to_regclass('public.public_club_info') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON public.public_club_info FROM PUBLIC, anon, authenticated';
  END IF;
END;
$legacy_tournament_views$;

CREATE VIEW public.public_tournament_registry
WITH (security_invoker = false) AS
SELECT
  registry.organization_id,
  organization.slug AS organization_slug,
  organization.name AS organization_name,
  tournament.value ->> 'id' AS id,
  COALESCE(NULLIF(tournament.value ->> 'name', ''), 'Torneo') AS name,
  tournament.value ->> 'type' AS type,
  tournament.value ->> 'category' AS category,
  tournament.value ->> 'gender' AS gender,
  tournament.value ->> 'phase' AS phase,
  tournament.value ->> 'createdAt' AS created_at,
  CASE
    WHEN COALESCE(tournament.value ->> 'courts', '') ~ '^[0-9]{1,2}$'
      THEN LEAST((tournament.value ->> 'courts')::integer, 32)
    ELSE NULL
  END AS courts,
  jsonb_build_object(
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
JOIN public.organizations AS organization
  ON organization.id = registry.organization_id
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(registry.data -> 'tournaments') = 'array'
      THEN registry.data -> 'tournaments'
    ELSE '[]'::jsonb
  END
) AS tournament(value)
WHERE registry.state_key = 'pilot_tournament_list'
  AND organization.is_active IS TRUE
  AND NULLIF(tournament.value ->> 'id', '') IS NOT NULL
  AND upper(COALESCE(tournament.value ->> 'phase', '')) IN (
    'EN CURSO', 'CLASIFICACION', 'CUADRO', 'FINALIZADO'
  );

CREATE VIEW public.public_tournament_state
WITH (security_invoker = false) AS
SELECT
  shared.organization_id,
  organization.slug AS organization_slug,
  organization.name AS organization_name,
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
JOIN public.organizations AS organization
  ON organization.id = shared.organization_id
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', pair.value -> 'id',
      'name', pair.value ->> 'name'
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
        'winner', CASE
          WHEN jsonb_typeof(knockout_item.value -> 'winner') = 'object'
            THEN jsonb_build_object('id', knockout_item.value -> 'winner' -> 'id', 'name', knockout_item.value -> 'winner' ->> 'name')
          ELSE NULL
        END,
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
      = substring(shared.state_key FROM length('pilot_tournament_state_') + 1)
  AND upper(COALESCE(shared.data ->> 'phase', '')) IN (
    'EN CURSO', 'CLASIFICACION', 'CUADRO', 'FINALIZADO'
  )
  AND organization.is_active IS TRUE;

-- These legacy single-active-club views are deliberately not public in a multi-tenant SaaS.
REVOKE ALL ON public.public_active_tournament FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_club_info FROM PUBLIC, anon, authenticated;

REVOKE ALL ON public.public_tournament_registry FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_tournament_state FROM PUBLIC, anon, authenticated;

-- The public-read Edge Function is the sole API path to these owner-rights projections.
GRANT SELECT ON public.public_tournament_registry,
  public.public_tournament_state
TO service_role;
