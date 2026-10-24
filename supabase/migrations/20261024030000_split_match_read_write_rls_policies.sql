-- Split management policies away from public SELECT policies.
-- Preserve the exact organization-manager predicate for each write operation.

DROP POLICY IF EXISTS matches_manage ON public.matches;

CREATE POLICY matches_insert_manage ON public.matches
  FOR INSERT TO public
  WITH CHECK (private.can_manage_org(private.match_org_id(id)));

CREATE POLICY matches_update_manage ON public.matches
  FOR UPDATE TO public
  USING (private.can_manage_org(private.match_org_id(id)))
  WITH CHECK (private.can_manage_org(private.match_org_id(id)));

CREATE POLICY matches_delete_manage ON public.matches
  FOR DELETE TO public
  USING (private.can_manage_org(private.match_org_id(id)));

DROP POLICY IF EXISTS live_points_manage ON public.match_live_points;

CREATE POLICY live_points_insert_manage ON public.match_live_points
  FOR INSERT TO public
  WITH CHECK (private.can_manage_org(private.match_org_id(match_id)));

CREATE POLICY live_points_update_manage ON public.match_live_points
  FOR UPDATE TO public
  USING (private.can_manage_org(private.match_org_id(match_id)))
  WITH CHECK (private.can_manage_org(private.match_org_id(match_id)));

CREATE POLICY live_points_delete_manage ON public.match_live_points
  FOR DELETE TO public
  USING (private.can_manage_org(private.match_org_id(match_id)));

DROP POLICY IF EXISTS match_participants_manage ON public.match_participants;

CREATE POLICY match_participants_insert_manage ON public.match_participants
  FOR INSERT TO public
  WITH CHECK (private.can_manage_org(private.match_org_id(match_id)));

CREATE POLICY match_participants_update_manage ON public.match_participants
  FOR UPDATE TO public
  USING (private.can_manage_org(private.match_org_id(match_id)))
  WITH CHECK (private.can_manage_org(private.match_org_id(match_id)));

CREATE POLICY match_participants_delete_manage ON public.match_participants
  FOR DELETE TO public
  USING (private.can_manage_org(private.match_org_id(match_id)));

DROP POLICY IF EXISTS match_players_manage ON public.match_players;

CREATE POLICY match_players_insert_manage ON public.match_players
  FOR INSERT TO public
  WITH CHECK (private.can_manage_org(private.match_org_id(match_id)));

CREATE POLICY match_players_update_manage ON public.match_players
  FOR UPDATE TO public
  USING (private.can_manage_org(private.match_org_id(match_id)))
  WITH CHECK (private.can_manage_org(private.match_org_id(match_id)));

CREATE POLICY match_players_delete_manage ON public.match_players
  FOR DELETE TO public
  USING (private.can_manage_org(private.match_org_id(match_id)));

DROP POLICY IF EXISTS match_sets_manage ON public.match_sets;

CREATE POLICY match_sets_insert_manage ON public.match_sets
  FOR INSERT TO public
  WITH CHECK (private.can_manage_org(private.match_org_id(match_id)));

CREATE POLICY match_sets_update_manage ON public.match_sets
  FOR UPDATE TO public
  USING (private.can_manage_org(private.match_org_id(match_id)))
  WITH CHECK (private.can_manage_org(private.match_org_id(match_id)));

CREATE POLICY match_sets_delete_manage ON public.match_sets
  FOR DELETE TO public
  USING (private.can_manage_org(private.match_org_id(match_id)));
