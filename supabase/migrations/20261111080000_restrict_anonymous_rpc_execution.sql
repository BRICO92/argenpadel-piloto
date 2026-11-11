ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;

-- Public EXECUTE is not required for helpers that read tournament/organization
-- data or for trigger functions. Keep authenticated/service callers working.
REVOKE EXECUTE ON FUNCTION public.fixture_candidate_penalty(uuid, uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.padeliq_opponent_repeat_penalty(uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.padeliq_partner_repeat_penalty(uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.touch_match_player_stats() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.validate_match_participants() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.fixture_candidate_penalty(uuid, uuid, uuid, uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.padeliq_opponent_repeat_penalty(uuid, uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.padeliq_partner_repeat_penalty(uuid, uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_updated_at() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.touch_match_player_stats() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validate_match_participants() TO authenticated, service_role;
