-- This helper has no RLS policy or other database-function callers.
-- It is not referenced by application code and is not intended as a public RPC.
-- Remove inherited/public execution while retaining the service-role grant.
REVOKE EXECUTE ON FUNCTION public.tournament_org_id(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tournament_org_id(uuid) TO service_role;
