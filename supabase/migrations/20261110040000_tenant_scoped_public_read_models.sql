-- Replace legacy global public projections with organization-aware, allowlisted read models.
-- The views remain inaccessible to anon/authenticated until the public API contract
-- and lifecycle are verified in a later block. Never grant direct access to shared state.

ALTER VIEW public.public_court_availability RENAME TO public_court_availability_legacy_unscoped;
ALTER VIEW public.public_open_matches RENAME TO public_open_matches_legacy_unscoped;
ALTER VIEW public.public_tournament_archives RENAME TO public_tournament_archives_legacy_unscoped;

REVOKE ALL ON public.public_court_availability_legacy_unscoped FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_open_matches_legacy_unscoped FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_tournament_archives_legacy_unscoped FROM PUBLIC, anon, authenticated;

-- A public listing may aggregate active clubs, but every row carries its tenant ID
-- and is sourced only from that tenant's state row. Reserved slots are not published.
CREATE VIEW public.public_court_availability
WITH (security_invoker = false) AS
SELECT
  shared.organization_id,
  organization.name AS organization_name,
  slot.id,
  slot.date,
  slot.time,
  slot.court,
  slot.duration,
  slot.status
FROM public.public_court_availability_legacy_unscoped AS slot
JOIN public.app_shared_state AS shared
  ON shared.state_key = 'court_slots'
JOIN public.organizations AS organization
  ON organization.id = shared.organization_id
WHERE organization.is_active IS TRUE
  AND slot.status = 'LIBRE';

-- Only matches explicitly open for joining are public. Participant names,
-- IDs, contact data and private enrollment details are not selected.
CREATE VIEW public.public_open_matches
WITH (security_invoker = false) AS
SELECT
  shared.organization_id,
  organization.name AS organization_name,
  match.id,
  match.date,
  match.time,
  match.court,
  match.level,
  match.club,
  match.player_count,
  match.spots,
  match.status,
  match.duration
FROM public.public_open_matches_legacy_unscoped AS match
JOIN public.app_shared_state AS shared
  ON shared.state_key = 'open_matches'
JOIN public.organizations AS organization
  ON organization.id = shared.organization_id
WHERE organization.is_active IS TRUE
  AND match.status = 'ABIERTO';

-- Public history is a deliberate display projection: no internal pair/player IDs,
-- contact details, payment data or raw JSON payloads are returned.
CREATE VIEW public.public_tournament_archives
WITH (security_invoker = false) AS
SELECT
  shared.organization_id,
  organization.name AS organization_name,
  archive.id,
  archive.name,
  archive.finalized_at,
  archive.config,
  CASE
    WHEN jsonb_typeof(archive.champion) = 'object'
      THEN jsonb_build_object('name', archive.champion ->> 'name')
    ELSE NULL
  END AS champion,
  jsonb_build_object(
    'pairs',
    COALESCE(pair_projection.pairs, '[]'::jsonb)
  ) AS fixture,
  COALESCE(result_projection.results, '[]'::jsonb) AS results,
  archive.knockout_match_count
FROM public.public_tournament_archives_legacy_unscoped AS archive
JOIN public.app_shared_state AS shared
  ON shared.state_key = 'pilot_tournament_archive_' || archive.id
JOIN public.organizations AS organization
  ON organization.id = shared.organization_id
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
      WHEN jsonb_typeof(archive.fixture -> 'pairs') = 'array'
        THEN archive.fixture -> 'pairs'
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
      WHEN jsonb_typeof(archive.results) = 'array'
        THEN archive.results
      ELSE '[]'::jsonb
    END
  ) WITH ORDINALITY AS result(value, ordinality)
) AS result_projection ON true
WHERE organization.is_active IS TRUE;

-- Default privileges are not an access contract. Keep all replacement views closed.
REVOKE ALL ON public.public_court_availability FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_open_matches FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_tournament_archives FROM PUBLIC, anon, authenticated;
