-- Cover selected foreign keys on scoring and tournament-support tables.
-- Keep this migration additive and repeat-safe.
CREATE INDEX IF NOT EXISTS idx_americano_rounds_session_id ON public.americano_rounds (session_id);
CREATE INDEX IF NOT EXISTS idx_fixture_violations_match_id ON public.fixture_violations (match_id);
CREATE INDEX IF NOT EXISTS idx_fixture_violations_player_id ON public.fixture_violations (player_id);
CREATE INDEX IF NOT EXISTS idx_fixture_violations_tournament_id ON public.fixture_violations (tournament_id);
CREATE INDEX IF NOT EXISTS idx_match_live_points_server_player_id ON public.match_live_points (server_player_id);
CREATE INDEX IF NOT EXISTS idx_match_live_points_server_team_id ON public.match_live_points (server_team_id);
CREATE INDEX IF NOT EXISTS idx_match_players_team_id ON public.match_players (team_id);
CREATE INDEX IF NOT EXISTS idx_match_point_events_created_by ON public.match_point_events (created_by);
