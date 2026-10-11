-- Keep RLS helper functions callable by policy evaluation, but remove them from
-- the PostgREST-exposed public schema so they are not directly callable as RPCs.
-- The private schema must remain excluded from Supabase's exposed API schemas.
CREATE SCHEMA IF NOT EXISTS private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;

ALTER FUNCTION public.can_manage_org(uuid) SET SCHEMA private;
ALTER FUNCTION public.can_moderate_org(uuid) SET SCHEMA private;
ALTER FUNCTION public.has_org_role(uuid, public.app_role[]) SET SCHEMA private;
ALTER FUNCTION public.is_org_member(uuid) SET SCHEMA private;
ALTER FUNCTION public.is_superadmin() SET SCHEMA private;
ALTER FUNCTION public.match_org_id(uuid) SET SCHEMA private;
ALTER FUNCTION public.tournament_category_org_id(uuid) SET SCHEMA private;

-- Update explicit helper references after moving the functions. CREATE OR REPLACE
-- preserves each function OID, so existing RLS policy dependencies remain intact.
CREATE OR REPLACE FUNCTION private.can_manage_org(p_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT private.is_superadmin()
      OR private.has_org_role(p_org, ARRAY['club_admin']::public.app_role[]);
$function$;

CREATE OR REPLACE FUNCTION private.can_moderate_org(p_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT private.is_superadmin()
      OR private.has_org_role(p_org, ARRAY['club_admin','moderator']::public.app_role[]);
$function$;

ALTER FUNCTION private.has_org_role(uuid, public.app_role[]) SET search_path = public, pg_temp;
ALTER FUNCTION private.is_org_member(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION private.is_superadmin() SET search_path = public, pg_temp;
ALTER FUNCTION private.match_org_id(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION private.tournament_category_org_id(uuid) SET search_path = public, pg_temp;

-- Remove implicit PUBLIC execution, then preserve only the explicit grants needed
-- by existing RLS policies for anonymous/public reads and authenticated operations.
REVOKE ALL ON FUNCTION private.can_manage_org(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.can_moderate_org(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.has_org_role(uuid, public.app_role[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_org_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_superadmin() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.match_org_id(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.tournament_category_org_id(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION private.can_manage_org(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_moderate_org(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_org_role(uuid, public.app_role[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_org_member(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_superadmin() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.match_org_id(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.tournament_category_org_id(uuid) TO anon, authenticated, service_role;

COMMENT ON SCHEMA private IS
  'Internal ArgenPadel helpers; do not add this schema to Supabase PostgREST exposed schemas.';
