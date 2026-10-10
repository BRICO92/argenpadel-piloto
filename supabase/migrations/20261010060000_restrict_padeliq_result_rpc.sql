-- Restrict the legacy PadelIQ mutation RPC to trusted server-side calls.
-- It accepts caller-supplied ratings and scores and runs as SECURITY DEFINER.
-- No application source call site is present in the repository; do not expose it
-- to browser/anonymous roles until a validated authenticated flow replaces it.
ALTER FUNCTION public.apply_padeliq_result(
  uuid, uuid, numeric, numeric, numeric, integer, integer, numeric
) SET search_path = public, pg_temp;

REVOKE ALL PRIVILEGES ON FUNCTION public.apply_padeliq_result(
  uuid, uuid, numeric, numeric, numeric, integer, integer, numeric
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.apply_padeliq_result(
  uuid, uuid, numeric, numeric, numeric, integer, integer, numeric
) TO service_role;
