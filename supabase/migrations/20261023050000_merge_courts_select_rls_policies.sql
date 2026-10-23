-- Remove overlapping SELECT policies while preserving public active-court reads
-- and organization-manager access to inactive courts.
BEGIN;

DROP POLICY IF EXISTS courts_manage ON public.courts;
DROP POLICY IF EXISTS courts_public_read ON public.courts;

CREATE POLICY courts_manage_insert
ON public.courts
AS PERMISSIVE
FOR INSERT
TO public
WITH CHECK (private.can_manage_org(organization_id));

CREATE POLICY courts_manage_update
ON public.courts
AS PERMISSIVE
FOR UPDATE
TO public
USING (private.can_manage_org(organization_id))
WITH CHECK (private.can_manage_org(organization_id));

CREATE POLICY courts_manage_delete
ON public.courts
AS PERMISSIVE
FOR DELETE
TO public
USING (private.can_manage_org(organization_id));

CREATE POLICY courts_read_active_or_manage
ON public.courts
AS PERMISSIVE
FOR SELECT
TO public
USING (is_active = true OR private.can_manage_org(organization_id));

COMMIT;
