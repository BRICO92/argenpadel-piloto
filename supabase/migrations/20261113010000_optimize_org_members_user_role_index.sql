-- Align the user-first organization-membership lookup with the RLS helper
-- private.is_superadmin(), which filters by both user_id and role.
-- The new index retains user_id as its leading key, so it also continues to
-- support the profiles(user_id) foreign-key maintenance path.
BEGIN;

CREATE INDEX IF NOT EXISTS organization_members_user_role_idx
  ON public.organization_members (user_id, role);

DROP INDEX IF EXISTS public.idx_org_members_user;

COMMIT;
