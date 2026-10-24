-- Split write authorization from SELECT policies on tournament-related tables.
-- Preserve the existing predicates exactly; only narrow command scope.

DROP POLICY IF EXISTS org_members_manage ON public.organization_members;
CREATE POLICY org_members_insert_manage ON public.organization_members
  FOR INSERT TO public WITH CHECK (private.can_manage_org(organization_id));
CREATE POLICY org_members_update_manage ON public.organization_members
  FOR UPDATE TO public
  USING (private.can_manage_org(organization_id))
  WITH CHECK (private.can_manage_org(organization_id));
CREATE POLICY org_members_delete_manage ON public.organization_members
  FOR DELETE TO public USING (private.can_manage_org(organization_id));

DROP POLICY IF EXISTS player_modalities_manage_self ON public.player_modalities;
CREATE POLICY player_modalities_insert_self ON public.player_modalities
  FOR INSERT TO public WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY player_modalities_update_self ON public.player_modalities
  FOR UPDATE TO public
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY player_modalities_delete_self ON public.player_modalities
  FOR DELETE TO public USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS team_members_manage ON public.team_members;
CREATE POLICY team_members_insert_manage ON public.team_members
  FOR INSERT TO public
  WITH CHECK (private.can_manage_org((SELECT private.tournament_category_org_id(teams.tournament_category_id)
    FROM teams WHERE teams.id = team_members.team_id)));
CREATE POLICY team_members_update_manage ON public.team_members
  FOR UPDATE TO public
  USING (private.can_manage_org((SELECT private.tournament_category_org_id(teams.tournament_category_id)
    FROM teams WHERE teams.id = team_members.team_id)))
  WITH CHECK (private.can_manage_org((SELECT private.tournament_category_org_id(teams.tournament_category_id)
    FROM teams WHERE teams.id = team_members.team_id)));
CREATE POLICY team_members_delete_manage ON public.team_members
  FOR DELETE TO public
  USING (private.can_manage_org((SELECT private.tournament_category_org_id(teams.tournament_category_id)
    FROM teams WHERE teams.id = team_members.team_id)));

DROP POLICY IF EXISTS teams_manage ON public.teams;
CREATE POLICY teams_insert_manage ON public.teams
  FOR INSERT TO public WITH CHECK (private.can_manage_org(private.tournament_category_org_id(tournament_category_id)));
CREATE POLICY teams_update_manage ON public.teams
  FOR UPDATE TO public
  USING (private.can_manage_org(private.tournament_category_org_id(tournament_category_id)))
  WITH CHECK (private.can_manage_org(private.tournament_category_org_id(tournament_category_id)));
CREATE POLICY teams_delete_manage ON public.teams
  FOR DELETE TO public USING (private.can_manage_org(private.tournament_category_org_id(tournament_category_id)));

DROP POLICY IF EXISTS tournament_categories_manage ON public.tournament_categories;
CREATE POLICY tournament_categories_insert_manage ON public.tournament_categories
  FOR INSERT TO public WITH CHECK (private.can_manage_org(private.tournament_category_org_id(id)));
CREATE POLICY tournament_categories_update_manage ON public.tournament_categories
  FOR UPDATE TO public
  USING (private.can_manage_org(private.tournament_category_org_id(id)))
  WITH CHECK (private.can_manage_org(private.tournament_category_org_id(id)));
CREATE POLICY tournament_categories_delete_manage ON public.tournament_categories
  FOR DELETE TO public USING (private.can_manage_org(private.tournament_category_org_id(id)));

DROP POLICY IF EXISTS rounds_manage ON public.tournament_rounds;
CREATE POLICY rounds_insert_manage ON public.tournament_rounds
  FOR INSERT TO public WITH CHECK (private.can_manage_org(private.tournament_category_org_id(tournament_category_id)));
CREATE POLICY rounds_update_manage ON public.tournament_rounds
  FOR UPDATE TO public
  USING (private.can_manage_org(private.tournament_category_org_id(tournament_category_id)))
  WITH CHECK (private.can_manage_org(private.tournament_category_org_id(tournament_category_id)));
CREATE POLICY rounds_delete_manage ON public.tournament_rounds
  FOR DELETE TO public USING (private.can_manage_org(private.tournament_category_org_id(tournament_category_id)));

DROP POLICY IF EXISTS series_manage ON public.tournament_series;
CREATE POLICY series_insert_manage ON public.tournament_series
  FOR INSERT TO public WITH CHECK (private.can_manage_org(organization_id));
CREATE POLICY series_update_manage ON public.tournament_series
  FOR UPDATE TO public
  USING (private.can_manage_org(organization_id))
  WITH CHECK (private.can_manage_org(organization_id));
CREATE POLICY series_delete_manage ON public.tournament_series
  FOR DELETE TO public USING (private.can_manage_org(organization_id));

DROP POLICY IF EXISTS sessions_manage ON public.tournament_sessions;
CREATE POLICY sessions_insert_manage ON public.tournament_sessions
  FOR INSERT TO public
  WITH CHECK (private.can_manage_org((SELECT tournaments.organization_id
    FROM tournaments WHERE tournaments.id = tournament_sessions.tournament_id)));
CREATE POLICY sessions_update_manage ON public.tournament_sessions
  FOR UPDATE TO public
  USING (private.can_manage_org((SELECT tournaments.organization_id
    FROM tournaments WHERE tournaments.id = tournament_sessions.tournament_id)))
  WITH CHECK (private.can_manage_org((SELECT tournaments.organization_id
    FROM tournaments WHERE tournaments.id = tournament_sessions.tournament_id)));
CREATE POLICY sessions_delete_manage ON public.tournament_sessions
  FOR DELETE TO public
  USING (private.can_manage_org((SELECT tournaments.organization_id
    FROM tournaments WHERE tournaments.id = tournament_sessions.tournament_id)));

DROP POLICY IF EXISTS tournaments_manage ON public.tournaments;
CREATE POLICY tournaments_insert_manage ON public.tournaments
  FOR INSERT TO public WITH CHECK (private.can_manage_org(organization_id));
CREATE POLICY tournaments_update_manage ON public.tournaments
  FOR UPDATE TO public
  USING (private.can_manage_org(organization_id))
  WITH CHECK (private.can_manage_org(organization_id));
CREATE POLICY tournaments_delete_manage ON public.tournaments
  FOR DELETE TO public USING (private.can_manage_org(organization_id));
