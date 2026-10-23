-- Merge the two permissive UPDATE policies without changing their authorization logic.
-- Previously, access was granted when either the organization moderator check passed
-- or the current user authored a comment that remained pending.
BEGIN;

DROP POLICY IF EXISTS comments_moderate ON public.comments;
DROP POLICY IF EXISTS comments_update_self_pending ON public.comments;

CREATE POLICY comments_update_author_or_moderator
ON public.comments
AS PERMISSIVE
FOR UPDATE
TO public
USING (
  private.can_moderate_org(organization_id)
  OR (
    author_id = (SELECT auth.uid())
    AND moderation_status = 'PENDING'::moderation_status
  )
)
WITH CHECK (
  private.can_moderate_org(organization_id)
  OR (
    author_id = (SELECT auth.uid())
    AND moderation_status = 'PENDING'::moderation_status
  )
);

COMMIT;
