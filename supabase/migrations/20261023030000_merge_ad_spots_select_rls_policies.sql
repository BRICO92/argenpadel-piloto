-- Remove the overlapping SELECT path while preserving all ad_spots access predicates.
-- Management remains organization-scoped for writes; reads allow active public rows
-- or any row the caller is authorized to manage.
BEGIN;

DROP POLICY IF EXISTS ad_spots_manage ON public.ad_spots;
DROP POLICY IF EXISTS ad_spots_public_read ON public.ad_spots;

CREATE POLICY ad_spots_manage_insert
ON public.ad_spots
AS PERMISSIVE
FOR INSERT
TO public
WITH CHECK (private.can_manage_org(organization_id));

CREATE POLICY ad_spots_manage_update
ON public.ad_spots
AS PERMISSIVE
FOR UPDATE
TO public
USING (private.can_manage_org(organization_id))
WITH CHECK (private.can_manage_org(organization_id));

CREATE POLICY ad_spots_manage_delete
ON public.ad_spots
AS PERMISSIVE
FOR DELETE
TO public
USING (private.can_manage_org(organization_id));

CREATE POLICY ad_spots_read_active_or_manage
ON public.ad_spots
AS PERMISSIVE
FOR SELECT
TO public
USING (
  is_active = true
  OR private.can_manage_org(organization_id)
);

COMMIT;
