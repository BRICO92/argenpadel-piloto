-- Remove the anonymous Data API read path to the raw operational state store.
-- Public clients must use the allowlisted public-read-models Edge Function instead.
-- Keep authenticated access unchanged; its row visibility remains controlled by RLS.
BEGIN;
REVOKE SELECT ON TABLE public.app_shared_state FROM PUBLIC, anon;
COMMIT;
