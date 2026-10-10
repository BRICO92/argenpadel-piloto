-- Ensure public-facing views apply the querying role's RLS policies.
-- PostgreSQL 15+ supports security_invoker views; production is PostgreSQL 17.
ALTER VIEW public.public_player_ranking SET (security_invoker = true);
ALTER VIEW public.public_tournament_standings SET (security_invoker = true);
