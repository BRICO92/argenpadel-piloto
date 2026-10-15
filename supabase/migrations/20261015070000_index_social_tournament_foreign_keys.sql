-- Cover remaining foreign keys for social, notification, and tournament history workflows.
-- Each index is additive and safe to re-run.
CREATE INDEX IF NOT EXISTS idx_comment_votes_user_id
  ON public.comment_votes (user_id);
CREATE INDEX IF NOT EXISTS idx_comments_author_id
  ON public.comments (author_id);
CREATE INDEX IF NOT EXISTS idx_comments_moderated_by
  ON public.comments (moderated_by);
CREATE INDEX IF NOT EXISTS idx_comments_organization_id
  ON public.comments (organization_id);
CREATE INDEX IF NOT EXISTS idx_comments_tournament_id
  ON public.comments (tournament_id);
CREATE INDEX IF NOT EXISTS idx_competition_notifications_organization_id
  ON public.competition_notifications (organization_id);
CREATE INDEX IF NOT EXISTS idx_competition_notifications_tournament_id
  ON public.competition_notifications (tournament_id);
CREATE INDEX IF NOT EXISTS idx_tournament_points_tournament_category_id
  ON public.tournament_points (tournament_category_id);
CREATE INDEX IF NOT EXISTS idx_tournament_points_tournament_id
  ON public.tournament_points (tournament_id);
CREATE INDEX IF NOT EXISTS idx_tournament_seeds_player_id
  ON public.tournament_seeds (player_id);
