-- Remove SELECT overlap from the self-management policy.
-- comment_votes_read already permits SELECT; write authorization stays scoped to auth.uid().
DROP POLICY IF EXISTS comment_votes_manage_self ON public.comment_votes;

CREATE POLICY comment_votes_insert_self
  ON public.comment_votes
  FOR INSERT
  TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY comment_votes_update_self
  ON public.comment_votes
  FOR UPDATE
  TO public
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY comment_votes_delete_self
  ON public.comment_votes
  FOR DELETE
  TO public
  USING (user_id = (SELECT auth.uid()));
