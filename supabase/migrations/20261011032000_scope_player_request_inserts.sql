-- Require self-service scheduling/replacement requests to originate from a player in that match.
-- Ownership of requested_by alone is insufficient: otherwise any signed-in user can
-- create requests against unrelated matches.
DROP POLICY IF EXISTS reschedules_insert_player ON public.match_reschedules;

CREATE POLICY reschedules_insert_player
ON public.match_reschedules
FOR INSERT
TO PUBLIC
WITH CHECK (
  requested_by = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.match_players AS mp
    WHERE mp.match_id = match_reschedules.match_id
      AND mp.player_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS replacement_create_self ON public.match_replacement_requests;

CREATE POLICY replacement_create_self
ON public.match_replacement_requests
FOR INSERT
TO PUBLIC
WITH CHECK (
  requested_by = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.match_players AS mp
    WHERE mp.match_id = match_replacement_requests.match_id
      AND mp.player_id = (SELECT auth.uid())
  )
);
