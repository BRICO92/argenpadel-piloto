-- Correct the participant correlation in the match reschedule read policy.
-- The old predicate compared mp.match_id to itself, allowing any player to satisfy
-- the participant clause and read reschedules for unrelated matches.
DROP POLICY IF EXISTS reschedules_player_read ON public.match_reschedules;

CREATE POLICY reschedules_player_read
ON public.match_reschedules
FOR SELECT
TO PUBLIC
USING (
  requested_by = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1
    FROM public.match_players AS mp
    WHERE mp.match_id = match_reschedules.match_id
      AND mp.player_id = (SELECT auth.uid())
  )
  OR public.can_manage_org(public.match_org_id(match_reschedules.match_id))
);
