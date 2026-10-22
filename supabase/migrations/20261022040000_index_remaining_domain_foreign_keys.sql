-- Cover the remaining audited single-column foreign keys in player, registration,
-- subscription, tournament-history, and photo workflows.
-- Additive indexes only; safe to re-run.
CREATE INDEX IF NOT EXISTS idx_photo_albums_organization_id
  ON public.photo_albums (organization_id);
CREATE INDEX IF NOT EXISTS idx_photo_albums_tournament_id
  ON public.photo_albums (tournament_id);
CREATE INDEX IF NOT EXISTS idx_photos_match_id
  ON public.photos (match_id);
CREATE INDEX IF NOT EXISTS idx_photos_organization_id
  ON public.photos (organization_id);
CREATE INDEX IF NOT EXISTS idx_photos_uploader_id
  ON public.photos (uploader_id);
CREATE INDEX IF NOT EXISTS idx_player_availability_organization_id
  ON public.player_availability (organization_id);
CREATE INDEX IF NOT EXISTS idx_player_category_history_category_id
  ON public.player_category_history (category_id);
CREATE INDEX IF NOT EXISTS idx_player_category_history_modality_id
  ON public.player_category_history (modality_id);
CREATE INDEX IF NOT EXISTS idx_player_category_history_previous_category_id
  ON public.player_category_history (previous_category_id);
CREATE INDEX IF NOT EXISTS idx_player_category_history_user_id
  ON public.player_category_history (user_id);
CREATE INDEX IF NOT EXISTS idx_ranking_snapshots_category_id
  ON public.ranking_snapshots (category_id);
CREATE INDEX IF NOT EXISTS idx_registrations_approved_by
  ON public.registrations (approved_by);
CREATE INDEX IF NOT EXISTS idx_registrations_captain_id
  ON public.registrations (captain_id);
CREATE INDEX IF NOT EXISTS idx_sponsors_organization_id
  ON public.sponsors (organization_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_organization_id
  ON public.subscriptions (organization_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan_id
  ON public.subscriptions (plan_id);
CREATE INDEX IF NOT EXISTS idx_tournament_categories_category_id
  ON public.tournament_categories (category_id);
CREATE INDEX IF NOT EXISTS idx_tournament_categories_modality_id
  ON public.tournament_categories (modality_id);
CREATE INDEX IF NOT EXISTS idx_tournament_opponent_history_player_a_id
  ON public.tournament_opponent_history (player_a_id);
CREATE INDEX IF NOT EXISTS idx_tournament_opponent_history_player_b_id
  ON public.tournament_opponent_history (player_b_id);
CREATE INDEX IF NOT EXISTS idx_tournament_pair_history_player_a_id
  ON public.tournament_pair_history (player_a_id);
CREATE INDEX IF NOT EXISTS idx_tournament_pair_history_player_b_id
  ON public.tournament_pair_history (player_b_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_created_by
  ON public.tournaments (created_by);
CREATE INDEX IF NOT EXISTS idx_tournaments_series_id
  ON public.tournaments (series_id);
