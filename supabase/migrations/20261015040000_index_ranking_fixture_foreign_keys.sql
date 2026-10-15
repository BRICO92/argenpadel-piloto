-- Cover foreign keys in ranking, modality and fixture-generation workflows.
-- Additive and repeat-safe: no data, permission, RLS or function changes.
CREATE INDEX IF NOT EXISTS idx_elo_history_elo_rating_id ON public.elo_history (elo_rating_id);
CREATE INDEX IF NOT EXISTS idx_elo_history_modality_id ON public.elo_history (modality_id);
CREATE INDEX IF NOT EXISTS idx_elo_ratings_current_category_id ON public.elo_ratings (current_category_id);
CREATE INDEX IF NOT EXISTS idx_elo_ratings_last_calculated_match_id ON public.elo_ratings (last_calculated_match_id);
CREATE INDEX IF NOT EXISTS idx_elo_ratings_modality_id ON public.elo_ratings (modality_id);
CREATE INDEX IF NOT EXISTS idx_fixture_generations_generated_by ON public.fixture_generations (generated_by);
CREATE INDEX IF NOT EXISTS idx_player_modalities_modality_id ON public.player_modalities (modality_id);
CREATE INDEX IF NOT EXISTS idx_teams_registration_id ON public.teams (registration_id);
