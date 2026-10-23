-- Merge overlapping banners SELECT policies without weakening public visibility windows
BEGIN;

DROP POLICY IF EXISTS banners_manage ON public.banners;
DROP POLICY IF EXISTS banners_public_read ON public.banners;

CREATE POLICY banners_manage_insert
ON public.banners
AS PERMISSIVE
FOR INSERT
TO public
WITH CHECK (private.can_manage_org(organization_id));

CREATE POLICY banners_manage_update
ON public.banners
AS PERMISSIVE
FOR UPDATE
TO public
USING (private.can_manage_org(organization_id))
WITH CHECK (private.can_manage_org(organization_id));

CREATE POLICY banners_manage_delete
ON public.banners
AS PERMISSIVE
FOR DELETE
TO public
USING (private.can_manage_org(organization_id));

CREATE POLICY banners_read_active_or_manage
ON public.banners
AS PERMISSIVE
FOR SELECT
TO public
USING (
  (
    status = 'ACTIVE'::ad_status
    AND (starts_at IS NULL OR starts_at <= now())
    AND (ends_at IS NULL OR ends_at >= now())
  )
  OR private.can_manage_org(organization_id)
);

COMMIT;
