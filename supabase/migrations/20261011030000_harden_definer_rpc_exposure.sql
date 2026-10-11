-- Harden existing SECURITY DEFINER helpers observed in the live Supabase audit.
-- Keep pg_temp explicitly last in the search path to prevent temporary-object shadowing.
ALTER FUNCTION public.can_manage_org(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.can_moderate_org(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.generate_tournament_sessions(uuid, date, integer, integer) SET search_path = public, pg_temp;
ALTER FUNCTION public.has_org_role(uuid, public.app_role[]) SET search_path = public, pg_temp;
ALTER FUNCTION public.is_org_member(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.is_superadmin() SET search_path = public, pg_temp;
ALTER FUNCTION public.match_org_id(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.tournament_category_org_id(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.tournament_org_id(uuid) SET search_path = public, pg_temp;

-- This RPC mutates tournament data and must not be callable without a user session.
-- The function body still validates organization-management privileges for authenticated callers.
REVOKE EXECUTE ON FUNCTION public.generate_tournament_sessions(uuid, date, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_tournament_sessions(uuid, date, integer, integer) TO authenticated, service_role;
