-- Replace legacy global public projections with organization-aware, allowlisted read models.
-- The views remain inaccessible to anon/authenticated until the public API contract
-- and lifecycle are verified in a later block. Never grant direct access to shared state.

DO $legacy_public_views$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relname = 'public_court_availability' AND c.relkind = 'v') THEN
    EXECUTE 'ALTER VIEW public.public_court_availability RENAME TO public_court_availability_legacy_unscoped';
    EXECUTE 'REVOKE ALL ON public.public_court_availability_legacy_unscoped FROM PUBLIC, anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relname = 'public_open_matches' AND c.relkind = 'v') THEN
    EXECUTE 'ALTER VIEW public.public_open_matches RENAME TO public_open_matches_legacy_unscoped';
    EXECUTE 'REVOKE ALL ON public.public_open_matches_legacy_unscoped FROM PUBLIC, anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relname = 'public_tournament_archives' AND c.relkind = 'v') THEN
    EXECUTE 'ALTER VIEW public.public_tournament_archives RENAME TO public_tournament_archives_legacy_unscoped';
    EXECUTE 'REVOKE ALL ON public.public_tournament_archives_legacy_unscoped FROM PUBLIC, anon, authenticated';
  END IF;
END;
$legacy_public_views$;

-- Read each tenant's JSON row directly. Wrapping a global legacy view and joining
-- on state_key would cross-join tenants because state_key is shared across orgs.
CREATE VIEW public.public_court_availability
WITH (security_invoker = false) AS
SELECT
  shared.organization_id,
  organization.name AS organization_name,
  slot.value ->> 'id' AS id,
  COALESCE(slot.value ->> 'date', '') AS date,
  COALESCE(slot.value ->> 'time', '') AS time,
  COALESCE(slot.value ->> 'court', '') AS court,
  CASE
    WHEN slot.value ->> 'duration' IN ('60', '90')
      THEN (slot.value ->> 'duration')::integer
    ELSE 60
  END AS duration,
  'LIBRE'::text AS status
FROM public.app_shared_state AS shared
JOIN public.organizations AS organization
  ON organization.id = shared.organization_id
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(shared.data -> 'slots') = 'array' THEN shared.data -> 'slots'
    ELSE '[]'::jsonb
  END
) AS slot(value)
WHERE shared.state_key = 'court_slots'
  AND organization.is_active IS TRUE
  AND NULLIF(slot.value ->> 'id', '') IS NOT NULL
  AND slot.value ->> 'status' = 'LIBRE';

CREATE VIEW public.public_open_matches
WITH (security_invoker = false) AS
SELECT
  shared.organization_id,
  organization.name AS organization_name,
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
    WHEN COALESCE(open_match.value ->> 'spots', '') ~ '^[0-9]{1,2}$'
      THEN LEAST((open_match.value ->> 'spots')::integer, 4)
    ELSE 0
  END AS spots,
  'ABIERTO'::text AS status,
  CASE
    WHEN open_match.value ->> 'duration' IN ('60', '90')
      THEN (open_match.value ->> 'duration')::integer
    ELSE 60
  END AS duration
FROM public.app_shared_state AS shared
JOIN public.organizations AS organization
  ON organization.id = shared.organization_id
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(shared.data -> 'matches') = 'array' THEN shared.data -> 'matches'
    ELSE '[]'::jsonb
  END
) AS open_match(value)
WHERE shared.state_key = 'open_matches'
  AND organization.is_active IS TRUE
  AND NULLIF(open_match.value ->> 'id', '') IS NOT NULL
  AND open_match.value ->> 'status' = 'ABIERTO';

-- Public history is a deliberate display projection: no internal pair/player IDs,
-- contact details, payment data or raw JSON payloads are returned.
CREATE VIEW public.public_tournament_archives
WITH (security_invoker = false) AS
SELECT
  archive.organization_id,
  organization.name AS organization_name,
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
  jsonb_build_object('pairs', COALESCE(pair_projection.pairs, '[]'::jsonb)) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  COALESCE(knockout_projection.match_count, 0) AS knockout_match_count
FROM public.app_shared_state AS archive
JOIN public.organizations AS organization
  ON organization.id = archive.organization_id
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'name', pair.value ->> 'name',
      'a', CASE
        WHEN jsonb_typeof(pair.value -> 'a') = 'object'
          THEN jsonb_build_object('name', pair.value -> 'a' ->> 'name')
        ELSE NULL
      END,
      'b', CASE
        WHEN jsonb_typeof(pair.value -> 'b') = 'object'
          THEN jsonb_build_object('name', pair.value -> 'b' ->> 'name')
        ELSE NULL
      END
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
  AND organization.is_active IS TRUE
  AND (
    upper(COALESCE(archive.data ->> 'phase', '')) = 'FINALIZADO'
    OR NULLIF(archive.data ->> 'finalizedAt', '') IS NOT NULL
  );

REVOKE ALL ON public.public_court_availability FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_open_matches FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_tournament_archives FROM PUBLIC, anon, authenticated;

-- Only the server-side public-read Edge Function may query these sanitized projections.
GRANT SELECT ON public.public_court_availability,
  public.public_open_matches,
  public.public_tournament_archives
TO service_role;
