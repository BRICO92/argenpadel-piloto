-- Remove direct Data API reads from raw operational and gallery tables.
-- Public clients must use the allowlisted public-read-models Edge Function:
-- it scopes gallery results by organization and returns only public fields.
-- Keep authenticated shared-state access unchanged here; tenant RLS replaces it
-- in the later organization-scoping migration.
BEGIN;
REVOKE SELECT ON TABLE public.app_shared_state FROM PUBLIC, anon;
REVOKE SELECT ON TABLE public.gallery_photos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.gallery_photos TO service_role;
COMMIT;
