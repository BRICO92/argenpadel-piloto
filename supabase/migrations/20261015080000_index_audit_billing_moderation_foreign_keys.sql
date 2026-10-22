-- Cover audited foreign keys in audit, billing, match-stat, and moderation workflows.
-- Additive indexes only; safe to re-run.
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id
  ON public.audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_banners_organization_id
  ON public.banners (organization_id);
CREATE INDEX IF NOT EXISTS idx_banners_tournament_id
  ON public.banners (tournament_id);
CREATE INDEX IF NOT EXISTS idx_invoices_organization_id
  ON public.invoices (organization_id);
CREATE INDEX IF NOT EXISTS idx_invoices_subscription_id
  ON public.invoices (subscription_id);
CREATE INDEX IF NOT EXISTS idx_match_player_stats_updated_by
  ON public.match_player_stats (updated_by);
CREATE INDEX IF NOT EXISTS idx_moderation_actions_moderation_id
  ON public.moderation_actions (moderation_id);
CREATE INDEX IF NOT EXISTS idx_moderation_actions_moderator_id
  ON public.moderation_actions (moderator_id);
CREATE INDEX IF NOT EXISTS idx_moderation_queue_assigned_to
  ON public.moderation_queue (assigned_to);
CREATE INDEX IF NOT EXISTS idx_moderation_queue_organization_id
  ON public.moderation_queue (organization_id);
