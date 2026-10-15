-- Cover match workflow foreign keys used by rescheduling, replacements and notifications.
-- Additive, repeat-safe: no data, permission, RLS or function changes.
CREATE INDEX IF NOT EXISTS idx_match_replacement_requests_match_id ON public.match_replacement_requests (match_id);
CREATE INDEX IF NOT EXISTS idx_match_replacement_requests_missing_player_id ON public.match_replacement_requests (missing_player_id);
CREATE INDEX IF NOT EXISTS idx_match_replacement_requests_replacement_player_id ON public.match_replacement_requests (replacement_player_id);
CREATE INDEX IF NOT EXISTS idx_match_replacement_requests_requested_by ON public.match_replacement_requests (requested_by);
CREATE INDEX IF NOT EXISTS idx_match_reschedules_match_id ON public.match_reschedules (match_id);
CREATE INDEX IF NOT EXISTS idx_match_reschedules_requested_by ON public.match_reschedules (requested_by);
CREATE INDEX IF NOT EXISTS idx_match_reschedules_approved_by ON public.match_reschedules (approved_by);
CREATE INDEX IF NOT EXISTS idx_competition_notifications_match_id ON public.competition_notifications (match_id);
