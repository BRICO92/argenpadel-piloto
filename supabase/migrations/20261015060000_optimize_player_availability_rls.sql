-- Optimize the self-only availability policy by caching auth.uid() per statement.
-- Preserve the existing permissive policy, command scope, roles and ownership checks.
DROP POLICY IF EXISTS availability_self ON public.player_availability;

CREATE POLICY availability_self
ON public.player_availability
AS PERMISSIVE
FOR ALL
TO public
USING (player_id = (SELECT auth.uid()))
WITH CHECK (player_id = (SELECT auth.uid()));
