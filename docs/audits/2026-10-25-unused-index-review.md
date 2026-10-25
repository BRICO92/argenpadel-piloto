# Auditoría de índices sin escaneos registrados — 2026-10-25

## Decisión ejecutiva

**No se elimina ningún índice en esta revisión.** El contador de uso en cero no demuestra que un índice sea inútil, especialmente en un piloto sin carga representativa.

La consulta de catálogo a Supabase encontró **117 índices no únicos sin escaneos registrados**. La clasificación de cada índice quedó así:

- **109** respaldan una o más claves foráneas mediante columnas iniciales del índice: conservar.
- **8** no respaldan directamente una clave foránea: conservar por ahora porque corresponden a filtros de consultas de dominio.
- **0** candidatos cubiertos por otro índice válido y listo.
- **0** índices inválidos o no listos.

No apareció ningún candidato redundante adicional después de la limpieza anterior de siete duplicados demostrados. La cobertura de claves foráneas verificada previamente fue **143/143**, sin FK sin índice válido de columnas iniciales.

> Limitación de medición: `pg_stat_database.stats_reset` devuelve `NULL`; por eso no hay una fecha de reinicio confiable para interpretar los ceros como una medición de uso a largo plazo. La recomendación del asesor es informativa, no una orden de borrado.

## Ocho índices específicos de consultas

Estos índices no cubren una FK por prefijo. Deben evaluarse con tráfico real antes de quitarlos.

| Tabla | Índice | Definición | Decisión |
|---|---|---|---|
| `banners` | `idx_banners_active` | `CREATE INDEX idx_banners_active ON public.banners USING btree (status, starts_at, ends_at)` | Conservar; medir con tráfico real |
| `cash_closings` | `cash_closings_date_idx` | `CREATE INDEX cash_closings_date_idx ON public.cash_closings USING btree (closing_date)` | Conservar; medir con tráfico real |
| `financial_transactions` | `financial_transactions_payment_method_idx` | `CREATE INDEX financial_transactions_payment_method_idx ON public.financial_transactions USING btree (payment_method)` | Conservar; medir con tráfico real |
| `financial_transactions` | `financial_transactions_source_type_idx` | `CREATE INDEX financial_transactions_source_type_idx ON public.financial_transactions USING btree (source_type)` | Conservar; medir con tráfico real |
| `financial_transactions` | `financial_transactions_transaction_date_idx` | `CREATE INDEX financial_transactions_transaction_date_idx ON public.financial_transactions USING btree (transaction_date)` | Conservar; medir con tráfico real |
| `matches` | `idx_matches_status_time` | `CREATE INDEX idx_matches_status_time ON public.matches USING btree (status, scheduled_at)` | Conservar; medir con tráfico real |
| `tournament_points` | `idx_points_expiry` | `CREATE INDEX idx_points_expiry ON public.tournament_points USING btree (expires_at, is_active)` | Conservar; medir con tráfico real |
| `tournaments` | `idx_tournaments_dates` | `CREATE INDEX idx_tournaments_dates ON public.tournaments USING btree (starts_at, ends_at)` | Conservar; medir con tráfico real |

## Inventario completo (117 índices)

Cada fila incluye la tabla, índice, tamaño, restricciones FK respaldadas y definición exacta observada en el catálogo.

| Tabla | Índice | Tamaño | Claves foráneas respaldadas | Definición |
|---|---|---:|---|---|
| `americano_rounds` | `idx_americano_rounds_session_id` | 8192 bytes | `americano_rounds_session_id_fkey` | `CREATE INDEX idx_americano_rounds_session_id ON public.americano_rounds USING btree (session_id)` |
| `audit_logs` | `idx_audit_logs_actor_id` | 8192 bytes | `audit_logs_actor_id_fkey` | `CREATE INDEX idx_audit_logs_actor_id ON public.audit_logs USING btree (actor_id)` |
| `audit_logs` | `idx_audit_org_created` | 8192 bytes | `audit_logs_organization_id_fkey` | `CREATE INDEX idx_audit_org_created ON public.audit_logs USING btree (organization_id, created_at DESC)` |
| `banner_clicks` | `idx_banner_clicks_banner_id` | 8192 bytes | `banner_clicks_banner_id_fkey` | `CREATE INDEX idx_banner_clicks_banner_id ON public.banner_clicks USING btree (banner_id)` |
| `banner_clicks` | `idx_banner_clicks_club_id` | 8192 bytes | `banner_clicks_club_id_fkey` | `CREATE INDEX idx_banner_clicks_club_id ON public.banner_clicks USING btree (club_id)` |
| `banner_clicks` | `idx_banner_clicks_user_id` | 8192 bytes | `banner_clicks_user_id_fkey` | `CREATE INDEX idx_banner_clicks_user_id ON public.banner_clicks USING btree (user_id)` |
| `banner_impressions` | `idx_banner_impressions_banner_id` | 8192 bytes | `banner_impressions_banner_id_fkey` | `CREATE INDEX idx_banner_impressions_banner_id ON public.banner_impressions USING btree (banner_id)` |
| `banner_impressions` | `idx_banner_impressions_club_id` | 8192 bytes | `banner_impressions_club_id_fkey` | `CREATE INDEX idx_banner_impressions_club_id ON public.banner_impressions USING btree (club_id)` |
| `banner_impressions` | `idx_banner_impressions_user_id` | 8192 bytes | `banner_impressions_user_id_fkey` | `CREATE INDEX idx_banner_impressions_user_id ON public.banner_impressions USING btree (user_id)` |
| `banners` | `idx_banners_ad_spot_id` | 8192 bytes | `banners_ad_spot_id_fkey` | `CREATE INDEX idx_banners_ad_spot_id ON public.banners USING btree (ad_spot_id)` |
| `banners` | `idx_banners_organization_id` | 8192 bytes | `banners_organization_id_fkey` | `CREATE INDEX idx_banners_organization_id ON public.banners USING btree (organization_id)` |
| `banners` | `idx_banners_sponsor_id` | 8192 bytes | `banners_sponsor_id_fkey` | `CREATE INDEX idx_banners_sponsor_id ON public.banners USING btree (sponsor_id)` |
| `banners` | `idx_banners_tournament_id` | 8192 bytes | `banners_tournament_id_fkey` | `CREATE INDEX idx_banners_tournament_id ON public.banners USING btree (tournament_id)` |
| `comment_votes` | `idx_comment_votes_user_id` | 8192 bytes | `comment_votes_user_id_fkey` | `CREATE INDEX idx_comment_votes_user_id ON public.comment_votes USING btree (user_id)` |
| `comments` | `idx_comments_author_id` | 8192 bytes | `comments_author_id_fkey` | `CREATE INDEX idx_comments_author_id ON public.comments USING btree (author_id)` |
| `comments` | `idx_comments_match_status` | 8192 bytes | `comments_match_id_fkey` | `CREATE INDEX idx_comments_match_status ON public.comments USING btree (match_id, moderation_status)` |
| `comments` | `idx_comments_moderated_by` | 8192 bytes | `comments_moderated_by_fkey` | `CREATE INDEX idx_comments_moderated_by ON public.comments USING btree (moderated_by)` |
| `comments` | `idx_comments_organization_id` | 8192 bytes | `comments_organization_id_fkey` | `CREATE INDEX idx_comments_organization_id ON public.comments USING btree (organization_id)` |
| `comments` | `idx_comments_tournament_id` | 8192 bytes | `comments_tournament_id_fkey` | `CREATE INDEX idx_comments_tournament_id ON public.comments USING btree (tournament_id)` |
| `competition_notifications` | `idx_competition_notifications_match_id` | 8192 bytes | `competition_notifications_match_id_fkey` | `CREATE INDEX idx_competition_notifications_match_id ON public.competition_notifications USING btree (match_id)` |
| `competition_notifications` | `idx_competition_notifications_organization_id` | 8192 bytes | `competition_notifications_organization_id_fkey` | `CREATE INDEX idx_competition_notifications_organization_id ON public.competition_notifications USING btree (organization_id)` |
| `competition_notifications` | `idx_competition_notifications_recipient` | 8192 bytes | `competition_notifications_recipient_id_fkey` | `CREATE INDEX idx_competition_notifications_recipient ON public.competition_notifications USING btree (recipient_id, read_at, created_at DESC)` |
| `competition_notifications` | `idx_competition_notifications_tournament_id` | 8192 bytes | `competition_notifications_tournament_id_fkey` | `CREATE INDEX idx_competition_notifications_tournament_id ON public.competition_notifications USING btree (tournament_id)` |
| `elo_history` | `idx_elo_history_elo_rating_id` | 8192 bytes | `elo_history_elo_rating_id_fkey` | `CREATE INDEX idx_elo_history_elo_rating_id ON public.elo_history USING btree (elo_rating_id)` |
| `elo_history` | `idx_elo_history_modality_id` | 8192 bytes | `elo_history_modality_id_fkey` | `CREATE INDEX idx_elo_history_modality_id ON public.elo_history USING btree (modality_id)` |
| `elo_history` | `idx_elo_history_player_date` | 8192 bytes | `elo_history_user_id_fkey` | `CREATE INDEX idx_elo_history_player_date ON public.elo_history USING btree (user_id, modality_id, calculated_at DESC)` |
| `elo_ratings` | `idx_elo_ratings_current_category_id` | 8192 bytes | `elo_ratings_current_category_id_fkey` | `CREATE INDEX idx_elo_ratings_current_category_id ON public.elo_ratings USING btree (current_category_id)` |
| `elo_ratings` | `idx_elo_ratings_last_calculated_match_id` | 8192 bytes | `elo_ratings_last_calculated_match_id_fkey` | `CREATE INDEX idx_elo_ratings_last_calculated_match_id ON public.elo_ratings USING btree (last_calculated_match_id)` |
| `elo_ratings` | `idx_elo_ratings_modality_id` | 8192 bytes | `elo_ratings_modality_id_fkey` | `CREATE INDEX idx_elo_ratings_modality_id ON public.elo_ratings USING btree (modality_id)` |
| `fixture_generations` | `idx_fixture_generations_generated_by` | 8192 bytes | `fixture_generations_generated_by_fkey` | `CREATE INDEX idx_fixture_generations_generated_by ON public.fixture_generations USING btree (generated_by)` |
| `fixture_generations` | `idx_fixture_generations_tournament` | 8192 bytes | `fixture_generations_tournament_id_fkey` | `CREATE INDEX idx_fixture_generations_tournament ON public.fixture_generations USING btree (tournament_id, created_at DESC)` |
| `fixture_violations` | `idx_fixture_violations_generation` | 8192 bytes | `fixture_violations_fixture_generation_id_fkey` | `CREATE INDEX idx_fixture_violations_generation ON public.fixture_violations USING btree (fixture_generation_id)` |
| `fixture_violations` | `idx_fixture_violations_match_id` | 8192 bytes | `fixture_violations_match_id_fkey` | `CREATE INDEX idx_fixture_violations_match_id ON public.fixture_violations USING btree (match_id)` |
| `fixture_violations` | `idx_fixture_violations_player_id` | 8192 bytes | `fixture_violations_player_id_fkey` | `CREATE INDEX idx_fixture_violations_player_id ON public.fixture_violations USING btree (player_id)` |
| `fixture_violations` | `idx_fixture_violations_tournament_id` | 8192 bytes | `fixture_violations_tournament_id_fkey` | `CREATE INDEX idx_fixture_violations_tournament_id ON public.fixture_violations USING btree (tournament_id)` |
| `invoices` | `idx_invoices_organization_id` | 8192 bytes | `invoices_organization_id_fkey` | `CREATE INDEX idx_invoices_organization_id ON public.invoices USING btree (organization_id)` |
| `invoices` | `idx_invoices_subscription_id` | 8192 bytes | `invoices_subscription_id_fkey` | `CREATE INDEX idx_invoices_subscription_id ON public.invoices USING btree (subscription_id)` |
| `match_live_points` | `idx_match_live_points_server_player_id` | 8192 bytes | `match_live_points_server_player_id_fkey` | `CREATE INDEX idx_match_live_points_server_player_id ON public.match_live_points USING btree (server_player_id)` |
| `match_live_points` | `idx_match_live_points_server_team_id` | 8192 bytes | `match_live_points_server_team_id_fkey` | `CREATE INDEX idx_match_live_points_server_team_id ON public.match_live_points USING btree (server_team_id)` |
| `match_participants` | `idx_match_participants_player` | 8192 bytes | `match_participants_player_id_fkey` | `CREATE INDEX idx_match_participants_player ON public.match_participants USING btree (player_id)` |
| `match_player_stats` | `idx_match_player_stats_player` | 8192 bytes | `match_player_stats_player_id_fkey` | `CREATE INDEX idx_match_player_stats_player ON public.match_player_stats USING btree (player_id, updated_at DESC)` |
| `match_player_stats` | `idx_match_player_stats_updated_by` | 8192 bytes | `match_player_stats_updated_by_fkey` | `CREATE INDEX idx_match_player_stats_updated_by ON public.match_player_stats USING btree (updated_by)` |
| `match_players` | `idx_match_players_player` | 8192 bytes | `match_players_player_id_fkey` | `CREATE INDEX idx_match_players_player ON public.match_players USING btree (player_id)` |
| `match_players` | `idx_match_players_team_id` | 8192 bytes | `match_players_team_id_fkey` | `CREATE INDEX idx_match_players_team_id ON public.match_players USING btree (team_id)` |
| `match_point_events` | `idx_match_point_events_created_by` | 8192 bytes | `match_point_events_created_by_fkey` | `CREATE INDEX idx_match_point_events_created_by ON public.match_point_events USING btree (created_by)` |
| `match_point_events` | `idx_match_point_events_match` | 8192 bytes | `match_point_events_match_id_fkey` | `CREATE INDEX idx_match_point_events_match ON public.match_point_events USING btree (match_id, set_number, point_number)` |
| `match_point_events` | `idx_match_point_events_player` | 8192 bytes | `match_point_events_winning_player_id_fkey` | `CREATE INDEX idx_match_point_events_player ON public.match_point_events USING btree (winning_player_id)` |
| `match_rating_results` | `idx_match_rating_results_player` | 8192 bytes | `match_rating_results_player_id_fkey` | `CREATE INDEX idx_match_rating_results_player ON public.match_rating_results USING btree (player_id, calculated_at DESC)` |
| `match_replacement_requests` | `idx_match_replacement_requests_match_id` | 8192 bytes | `match_replacement_requests_match_id_fkey` | `CREATE INDEX idx_match_replacement_requests_match_id ON public.match_replacement_requests USING btree (match_id)` |
| `match_replacement_requests` | `idx_match_replacement_requests_missing_player_id` | 8192 bytes | `match_replacement_requests_missing_player_id_fkey` | `CREATE INDEX idx_match_replacement_requests_missing_player_id ON public.match_replacement_requests USING btree (missing_player_id)` |
| `match_replacement_requests` | `idx_match_replacement_requests_replacement_player_id` | 8192 bytes | `match_replacement_requests_replacement_player_id_fkey` | `CREATE INDEX idx_match_replacement_requests_replacement_player_id ON public.match_replacement_requests USING btree (replacement_player_id)` |
| `match_replacement_requests` | `idx_match_replacement_requests_requested_by` | 8192 bytes | `match_replacement_requests_requested_by_fkey` | `CREATE INDEX idx_match_replacement_requests_requested_by ON public.match_replacement_requests USING btree (requested_by)` |
| `match_reschedules` | `idx_match_reschedules_approved_by` | 8192 bytes | `match_reschedules_approved_by_fkey` | `CREATE INDEX idx_match_reschedules_approved_by ON public.match_reschedules USING btree (approved_by)` |
| `match_reschedules` | `idx_match_reschedules_match_id` | 8192 bytes | `match_reschedules_match_id_fkey` | `CREATE INDEX idx_match_reschedules_match_id ON public.match_reschedules USING btree (match_id)` |
| `match_reschedules` | `idx_match_reschedules_requested_by` | 8192 bytes | `match_reschedules_requested_by_fkey` | `CREATE INDEX idx_match_reschedules_requested_by ON public.match_reschedules USING btree (requested_by)` |
| `matches` | `idx_matches_court_time` | 8192 bytes | `matches_court_id_fkey` | `CREATE INDEX idx_matches_court_time ON public.matches USING btree (court_id, scheduled_at)` |
| `matches` | `idx_matches_finalized_by` | 8192 bytes | `matches_finalized_by_fkey` | `CREATE INDEX idx_matches_finalized_by ON public.matches USING btree (finalized_by)` |
| `matches` | `idx_matches_rescheduled_from` | 8192 bytes | `matches_rescheduled_from_fkey` | `CREATE INDEX idx_matches_rescheduled_from ON public.matches USING btree (rescheduled_from)` |
| `matches` | `idx_matches_round` | 8192 bytes | `matches_tournament_round_id_fkey` | `CREATE INDEX idx_matches_round ON public.matches USING btree (tournament_round_id)` |
| `matches` | `idx_matches_session` | 8192 bytes | `matches_session_id_fkey` | `CREATE INDEX idx_matches_session ON public.matches USING btree (session_id)` |
| `matches` | `idx_matches_team_a_id` | 8192 bytes | `matches_team_a_id_fkey` | `CREATE INDEX idx_matches_team_a_id ON public.matches USING btree (team_a_id)` |
| `matches` | `idx_matches_team_b_id` | 8192 bytes | `matches_team_b_id_fkey` | `CREATE INDEX idx_matches_team_b_id ON public.matches USING btree (team_b_id)` |
| `matches` | `idx_matches_winner_team_id` | 8192 bytes | `matches_winner_team_id_fkey` | `CREATE INDEX idx_matches_winner_team_id ON public.matches USING btree (winner_team_id)` |
| `moderation_actions` | `idx_moderation_actions_moderation_id` | 8192 bytes | `moderation_actions_moderation_id_fkey` | `CREATE INDEX idx_moderation_actions_moderation_id ON public.moderation_actions USING btree (moderation_id)` |
| `moderation_actions` | `idx_moderation_actions_moderator_id` | 8192 bytes | `moderation_actions_moderator_id_fkey` | `CREATE INDEX idx_moderation_actions_moderator_id ON public.moderation_actions USING btree (moderator_id)` |
| `moderation_queue` | `idx_moderation_queue_assigned_to` | 8192 bytes | `moderation_queue_assigned_to_fkey` | `CREATE INDEX idx_moderation_queue_assigned_to ON public.moderation_queue USING btree (assigned_to)` |
| `moderation_queue` | `idx_moderation_queue_organization_id` | 8192 bytes | `moderation_queue_organization_id_fkey` | `CREATE INDEX idx_moderation_queue_organization_id ON public.moderation_queue USING btree (organization_id)` |
| `organization_members` | `idx_org_members_user` | 8192 bytes | `organization_members_user_id_fkey` | `CREATE INDEX idx_org_members_user ON public.organization_members USING btree (user_id)` |
| `photo_album_items` | `idx_photo_album_items_photo_id` | 8192 bytes | `photo_album_items_photo_id_fkey` | `CREATE INDEX idx_photo_album_items_photo_id ON public.photo_album_items USING btree (photo_id)` |
| `photo_albums` | `idx_photo_albums_cover_photo_id` | 8192 bytes | `photo_albums_cover_photo_id_fkey` | `CREATE INDEX idx_photo_albums_cover_photo_id ON public.photo_albums USING btree (cover_photo_id)` |
| `photo_albums` | `idx_photo_albums_organization_id` | 8192 bytes | `photo_albums_organization_id_fkey` | `CREATE INDEX idx_photo_albums_organization_id ON public.photo_albums USING btree (organization_id)` |
| `photo_albums` | `idx_photo_albums_tournament_id` | 8192 bytes | `photo_albums_tournament_id_fkey` | `CREATE INDEX idx_photo_albums_tournament_id ON public.photo_albums USING btree (tournament_id)` |
| `photos` | `idx_photos_match_id` | 8192 bytes | `photos_match_id_fkey` | `CREATE INDEX idx_photos_match_id ON public.photos USING btree (match_id)` |
| `photos` | `idx_photos_organization_id` | 8192 bytes | `photos_organization_id_fkey` | `CREATE INDEX idx_photos_organization_id ON public.photos USING btree (organization_id)` |
| `photos` | `idx_photos_tournament` | 8192 bytes | `photos_tournament_id_fkey` | `CREATE INDEX idx_photos_tournament ON public.photos USING btree (tournament_id)` |
| `photos` | `idx_photos_uploader_id` | 8192 bytes | `photos_uploader_id_fkey` | `CREATE INDEX idx_photos_uploader_id ON public.photos USING btree (uploader_id)` |
| `player_availability` | `idx_player_availability_organization_id` | 8192 bytes | `player_availability_organization_id_fkey` | `CREATE INDEX idx_player_availability_organization_id ON public.player_availability USING btree (organization_id)` |
| `player_availability` | `idx_player_availability_player` | 8192 bytes | `player_availability_player_id_fkey` | `CREATE INDEX idx_player_availability_player ON public.player_availability USING btree (player_id, weekday)` |
| `player_category_history` | `idx_player_category_history_category_id` | 8192 bytes | `player_category_history_category_id_fkey` | `CREATE INDEX idx_player_category_history_category_id ON public.player_category_history USING btree (category_id)` |
| `player_category_history` | `idx_player_category_history_modality_id` | 8192 bytes | `player_category_history_modality_id_fkey` | `CREATE INDEX idx_player_category_history_modality_id ON public.player_category_history USING btree (modality_id)` |
| `player_category_history` | `idx_player_category_history_previous_category_id` | 8192 bytes | `player_category_history_previous_category_id_fkey` | `CREATE INDEX idx_player_category_history_previous_category_id ON public.player_category_history USING btree (previous_category_id)` |
| `player_category_history` | `idx_player_category_history_user_id` | 8192 bytes | `player_category_history_user_id_fkey` | `CREATE INDEX idx_player_category_history_user_id ON public.player_category_history USING btree (user_id)` |
| `player_modalities` | `idx_player_modalities_modality_id` | 8192 bytes | `player_modalities_modality_id_fkey` | `CREATE INDEX idx_player_modalities_modality_id ON public.player_modalities USING btree (modality_id)` |
| `ranking_snapshots` | `idx_ranking_modality_date` | 8192 bytes | `ranking_snapshots_modality_id_fkey` | `CREATE INDEX idx_ranking_modality_date ON public.ranking_snapshots USING btree (modality_id, snapshot_date DESC)` |
| `ranking_snapshots` | `idx_ranking_snapshots_category_id` | 8192 bytes | `ranking_snapshots_category_id_fkey` | `CREATE INDEX idx_ranking_snapshots_category_id ON public.ranking_snapshots USING btree (category_id)` |
| `registrations` | `idx_registrations_approved_by` | 8192 bytes | `registrations_approved_by_fkey` | `CREATE INDEX idx_registrations_approved_by ON public.registrations USING btree (approved_by)` |
| `registrations` | `idx_registrations_captain_id` | 8192 bytes | `registrations_captain_id_fkey` | `CREATE INDEX idx_registrations_captain_id ON public.registrations USING btree (captain_id)` |
| `registrations` | `idx_registrations_tc_status` | 8192 bytes | `registrations_tournament_category_id_fkey` | `CREATE INDEX idx_registrations_tc_status ON public.registrations USING btree (tournament_category_id, status)` |
| `sponsors` | `idx_sponsors_organization_id` | 8192 bytes | `sponsors_organization_id_fkey` | `CREATE INDEX idx_sponsors_organization_id ON public.sponsors USING btree (organization_id)` |
| `subscriptions` | `idx_subscriptions_organization_id` | 8192 bytes | `subscriptions_organization_id_fkey` | `CREATE INDEX idx_subscriptions_organization_id ON public.subscriptions USING btree (organization_id)` |
| `subscriptions` | `idx_subscriptions_plan_id` | 8192 bytes | `subscriptions_plan_id_fkey` | `CREATE INDEX idx_subscriptions_plan_id ON public.subscriptions USING btree (plan_id)` |
| `team_members` | `idx_team_members_player` | 8192 bytes | `team_members_player_id_fkey` | `CREATE INDEX idx_team_members_player ON public.team_members USING btree (player_id)` |
| `teams` | `idx_teams_registration_id` | 8192 bytes | `teams_registration_id_fkey` | `CREATE INDEX idx_teams_registration_id ON public.teams USING btree (registration_id)` |
| `teams` | `idx_teams_tc` | 8192 bytes | `teams_tournament_category_id_fkey` | `CREATE INDEX idx_teams_tc ON public.teams USING btree (tournament_category_id)` |
| `tournament_categories` | `idx_tournament_categories_category_id` | 8192 bytes | `tournament_categories_category_id_fkey` | `CREATE INDEX idx_tournament_categories_category_id ON public.tournament_categories USING btree (category_id)` |
| `tournament_categories` | `idx_tournament_categories_modality_id` | 8192 bytes | `tournament_categories_modality_id_fkey` | `CREATE INDEX idx_tournament_categories_modality_id ON public.tournament_categories USING btree (modality_id)` |
| `tournament_opponent_history` | `idx_tournament_opponent_history_player_a_id` | 8192 bytes | `tournament_opponent_history_player_a_id_fkey` | `CREATE INDEX idx_tournament_opponent_history_player_a_id ON public.tournament_opponent_history USING btree (player_a_id)` |
| `tournament_opponent_history` | `idx_tournament_opponent_history_player_b_id` | 8192 bytes | `tournament_opponent_history_player_b_id_fkey` | `CREATE INDEX idx_tournament_opponent_history_player_b_id ON public.tournament_opponent_history USING btree (player_b_id)` |
| `tournament_pair_history` | `idx_tournament_pair_history_player_a_id` | 8192 bytes | `tournament_pair_history_player_a_id_fkey` | `CREATE INDEX idx_tournament_pair_history_player_a_id ON public.tournament_pair_history USING btree (player_a_id)` |
| `tournament_pair_history` | `idx_tournament_pair_history_player_b_id` | 8192 bytes | `tournament_pair_history_player_b_id_fkey` | `CREATE INDEX idx_tournament_pair_history_player_b_id ON public.tournament_pair_history USING btree (player_b_id)` |
| `tournament_points` | `idx_points_player_date` | 8192 bytes | `tournament_points_user_id_fkey` | `CREATE INDEX idx_points_player_date ON public.tournament_points USING btree (user_id, earned_at DESC)` |
| `tournament_points` | `idx_tournament_points_tournament_category_id` | 8192 bytes | `tournament_points_tournament_category_id_fkey` | `CREATE INDEX idx_tournament_points_tournament_category_id ON public.tournament_points USING btree (tournament_category_id)` |
| `tournament_points` | `idx_tournament_points_tournament_id` | 8192 bytes | `tournament_points_tournament_id_fkey` | `CREATE INDEX idx_tournament_points_tournament_id ON public.tournament_points USING btree (tournament_id)` |
| `tournament_rounds` | `idx_rounds_tc` | 8192 bytes | `tournament_rounds_tournament_category_id_fkey` | `CREATE INDEX idx_rounds_tc ON public.tournament_rounds USING btree (tournament_category_id)` |
| `tournament_seeds` | `idx_tournament_seeds_player_id` | 8192 bytes | `tournament_seeds_player_id_fkey` | `CREATE INDEX idx_tournament_seeds_player_id ON public.tournament_seeds USING btree (player_id)` |
| `tournament_sessions` | `idx_sessions_tournament_date` | 8192 bytes | `tournament_sessions_tournament_id_fkey` | `CREATE INDEX idx_sessions_tournament_date ON public.tournament_sessions USING btree (tournament_id, scheduled_date)` |
| `tournaments` | `idx_tournaments_created_by` | 8192 bytes | `tournaments_created_by_fkey` | `CREATE INDEX idx_tournaments_created_by ON public.tournaments USING btree (created_by)` |
| `tournaments` | `idx_tournaments_org_status` | 8192 bytes | `tournaments_organization_id_fkey` | `CREATE INDEX idx_tournaments_org_status ON public.tournaments USING btree (organization_id, status)` |
| `tournaments` | `idx_tournaments_series_id` | 8192 bytes | `tournaments_series_id_fkey` | `CREATE INDEX idx_tournaments_series_id ON public.tournaments USING btree (series_id)` |
| `banners` | `idx_banners_active` | 8192 bytes | `—` | `CREATE INDEX idx_banners_active ON public.banners USING btree (status, starts_at, ends_at)` |
| `cash_closings` | `cash_closings_date_idx` | 8192 bytes | `—` | `CREATE INDEX cash_closings_date_idx ON public.cash_closings USING btree (closing_date)` |
| `financial_transactions` | `financial_transactions_payment_method_idx` | 8192 bytes | `—` | `CREATE INDEX financial_transactions_payment_method_idx ON public.financial_transactions USING btree (payment_method)` |
| `financial_transactions` | `financial_transactions_source_type_idx` | 8192 bytes | `—` | `CREATE INDEX financial_transactions_source_type_idx ON public.financial_transactions USING btree (source_type)` |
| `financial_transactions` | `financial_transactions_transaction_date_idx` | 8192 bytes | `—` | `CREATE INDEX financial_transactions_transaction_date_idx ON public.financial_transactions USING btree (transaction_date)` |
| `matches` | `idx_matches_status_time` | 8192 bytes | `—` | `CREATE INDEX idx_matches_status_time ON public.matches USING btree (status, scheduled_at)` |
| `tournament_points` | `idx_points_expiry` | 8192 bytes | `—` | `CREATE INDEX idx_points_expiry ON public.tournament_points USING btree (expires_at, is_active)` |
| `tournaments` | `idx_tournaments_dates` | 8192 bytes | `—` | `CREATE INDEX idx_tournaments_dates ON public.tournaments USING btree (starts_at, ends_at)` |

## Criterio para una futura eliminación

Solo proponer un `DROP INDEX` cuando se demuestre una de estas condiciones:

1. Redundancia real con otro índice válido y listo que cubra las mismas columnas clave en el mismo orden inicial.
2. Ausencia de dependencia de claves foráneas y ausencia de consultas activas que usen el índice, confirmadas con telemetría representativa y un periodo de observación suficiente.
3. Prueba en staging con volumen y consultas representativas, sin regresiones de latencia ni operaciones de integridad.

No ejecutar borrados masivos para silenciar el aviso del asesor.
