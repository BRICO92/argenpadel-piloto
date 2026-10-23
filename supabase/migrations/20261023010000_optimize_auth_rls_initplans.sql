-- Optimize per-row auth helper evaluation in the 17 policies reported by Supabase's auth_rls_initplan advisor.
-- Only wrap auth.uid()/auth.jwt() calls in scalar SELECTs; preserve policy scope, command, roles, and intent.
ALTER POLICY replacement_read_participant ON public.match_replacement_requests
  USING ((requested_by = (SELECT auth.uid()) OR replacement_player_id = (SELECT auth.uid()) OR private.can_manage_org(private.match_org_id(match_id))));

ALTER POLICY notifications_self ON public.competition_notifications
  USING (recipient_id = (SELECT auth.uid()));
ALTER POLICY notifications_mark_read ON public.competition_notifications
  USING (recipient_id = (SELECT auth.uid()))
  WITH CHECK (recipient_id = (SELECT auth.uid()));

ALTER POLICY profiles_update_self ON public.profiles
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

ALTER POLICY player_modalities_manage_self ON public.player_modalities
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

ALTER POLICY comments_insert_self ON public.comments
  WITH CHECK (author_id = (SELECT auth.uid()));
ALTER POLICY comments_update_self_pending ON public.comments
  USING ((author_id = (SELECT auth.uid()) AND moderation_status = 'PENDING'::moderation_status))
  WITH CHECK ((author_id = (SELECT auth.uid()) AND moderation_status = 'PENDING'::moderation_status));

ALTER POLICY comment_votes_manage_self ON public.comment_votes
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

ALTER POLICY org_members_read ON public.organization_members
  USING ((user_id = (SELECT auth.uid()) OR private.is_org_member(organization_id) OR private.is_superadmin()));

ALTER POLICY club_financial_config_read ON public.club_financial_config
  USING ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text);
ALTER POLICY club_financial_config_write ON public.club_financial_config
  USING ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text)
  WITH CHECK ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text);

ALTER POLICY financial_transactions_read ON public.financial_transactions
  USING ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text);
ALTER POLICY financial_transactions_write ON public.financial_transactions
  USING ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text)
  WITH CHECK ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text);

ALTER POLICY cash_closings_read ON public.cash_closings
  USING ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text);
ALTER POLICY cash_closings_write ON public.cash_closings
  USING ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text)
  WITH CHECK ((((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text);

ALTER POLICY app_shared_state_admin_insert ON public.app_shared_state
  WITH CHECK ((state_key = ANY (ARRAY['court_slots'::text, 'recurring_bookings'::text]) AND (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text));
ALTER POLICY app_shared_state_admin_update ON public.app_shared_state
  USING ((state_key = ANY (ARRAY['court_slots'::text, 'recurring_bookings'::text]) AND (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text))
  WITH CHECK ((state_key = ANY (ARRAY['court_slots'::text, 'recurring_bookings'::text]) AND (((SELECT auth.jwt()) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text));
