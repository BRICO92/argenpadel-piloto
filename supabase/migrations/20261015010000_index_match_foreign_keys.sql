-- Cover the most important missing foreign-key indexes on matches.
-- The table is currently small; regular CREATE INDEX keeps the migration transactional.
CREATE INDEX IF NOT EXISTS idx_matches_team_a_id ON public.matches (team_a_id);
CREATE INDEX IF NOT EXISTS idx_matches_team_b_id ON public.matches (team_b_id);
CREATE INDEX IF NOT EXISTS idx_matches_winner_team_id ON public.matches (winner_team_id);
CREATE INDEX IF NOT EXISTS idx_matches_finalized_by ON public.matches (finalized_by);
CREATE INDEX IF NOT EXISTS idx_matches_rescheduled_from ON public.matches (rescheduled_from);
