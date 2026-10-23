-- Merge overlapping sponsor SELECT policies while preserving public active reads
-- and organization-manager access to inactive sponsors.
BEGIN;

DROP POLICY IF EXISTS sponsors_manage ON public.sponsors;
DROP POLICY IF EXISTS sponsors_public_read ON public.sponsors;

CREATE POLICY sponsors_manage_insert
ON public.sponsors
AS PERMISSIVE
FOR INSERT
TO public
WITH CHECK (private.can_manage_org(organization_id));

CREATE POLICY sponsors_manage_update
ON public.sponsors
AS PERMISSIVE
FOR UPDATE
TO public
USING (private.can_manage_org(organization_id))
WITH CHECK (private.can_manage_org(organization_id));

CREATE POLICY sponsors_manage_delete
ON public.sponsors
AS PERMISSIVE
FOR DELETE
TO public
USING (private.can_manage_org(organization_id));

CREATE POLICY sponsors_read_active_or_manage
ON public.sponsors
AS PERMISSIVE
FOR SELECT
TO public
USING (status = 'active'::text OR private.can_manage_org(organization_id));

COMMIT;
