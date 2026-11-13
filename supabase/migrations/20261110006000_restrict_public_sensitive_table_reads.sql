-- Remove direct access to tables whose public API is an allowlisted Edge Function.
-- organizations is exposed through public-read-models with safe columns only.
-- profiles contains phone, birth date and QR token; sponsors contains contact data.
-- tournaments are exposed through public_tournament_* read models, not raw rows.
BEGIN;
REVOKE SELECT ON TABLE public.organizations, public.profiles, public.sponsors
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.organizations, public.profiles, public.sponsors
  TO service_role;
REVOKE SELECT ON TABLE public.tournaments FROM PUBLIC, anon;
COMMIT;
