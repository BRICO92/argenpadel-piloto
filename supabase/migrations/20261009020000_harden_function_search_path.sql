-- Pin search_path on pure helpers and trigger functions flagged by Supabase's security advisor.
-- Keep public explicit for existing unqualified references and pg_temp last to avoid temp-object shadowing.
ALTER FUNCTION public.set_updated_at() SET search_path = public, pg_temp;
ALTER FUNCTION public.padeliq_expected_score(numeric, numeric) SET search_path = public, pg_temp;
ALTER FUNCTION public.padeliq_margin_multiplier(integer, integer) SET search_path = public, pg_temp;
ALTER FUNCTION public.padeliq_upset_multiplier(numeric, numeric) SET search_path = public, pg_temp;
ALTER FUNCTION public.padeliq_confidence_multiplier(integer) SET search_path = public, pg_temp;
ALTER FUNCTION public.touch_match_player_stats() SET search_path = public, pg_temp;
ALTER FUNCTION public.validate_match_participants() SET search_path = public, pg_temp;
ALTER FUNCTION public.normalized_player_pair(uuid, uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.padeliq_partner_repeat_penalty(uuid, uuid, uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.padeliq_opponent_repeat_penalty(uuid, uuid, uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.padeliq_pair_balance_penalty(numeric, numeric) SET search_path = public, pg_temp;
ALTER FUNCTION public.fixture_candidate_penalty(uuid, uuid, uuid, uuid, uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.fixture_quality_score(numeric, numeric, numeric, numeric, numeric) SET search_path = public, pg_temp;
