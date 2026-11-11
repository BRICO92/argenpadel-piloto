-- Remove direct anonymous write privileges from public tables and views.
-- RLS remains the row-level authorization boundary for authenticated users.
-- The only intentional anonymous writes are aggregate banner analytics.
DO $migration$
DECLARE
  relation record;
BEGIN
  FOR relation IN
    SELECT n.nspname, c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p', 'v')
  LOOP
    EXECUTE format(
      'REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE %I.%I FROM anon',
      relation.nspname,
      relation.relname
    );
  END LOOP;
END;
$migration$;

-- MAINTAIN is independent from row writes and must never be available to anon.
REVOKE MAINTAIN ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon;

-- These tables are private/admin-only. RLS already prevents anon from seeing
-- their rows; remove the unnecessary direct SELECT grant as defense in depth.
REVOKE SELECT ON TABLE
  public.app_shared_state,
  public.audit_logs,
  public.americano_configs,
  public.banner_clicks,
  public.banner_impressions,
  public.comment_votes,
  public.competition_notifications,
  public.fixture_generations,
  public.fixture_violations,
  public.invoices,
  public.league_configs,
  public.match_replacement_requests,
  public.match_reschedules,
  public.moderation_actions,
  public.moderation_queue,
  public.organization_members,
  public.player_availability,
  public.registrations,
  public.subscriptions,
  public.tournament_opponent_history,
  public.tournament_pair_history,
  public.tournament_seeds
FROM anon;

-- Keep only anonymous INSERT on the two public, write-only analytics endpoints.
GRANT INSERT ON TABLE public.banner_clicks, public.banner_impressions TO anon;

-- Prevent future tables created by the migration owner from inheriting
-- anonymous write privileges. Authenticated grants are intentionally untouched.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE MAINTAIN ON TABLES FROM PUBLIC, anon;

-- Sequences are a separate privilege surface from tables. Anonymous analytics
-- inserts need USAGE on their two serial sequences, but no sequence reads or
-- setval/UPDATE capability. Audit-log identifiers are never public.
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon;
GRANT USAGE ON SEQUENCE
  public.banner_clicks_id_seq,
  public.banner_impressions_id_seq
TO anon;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;

-- Public EXECUTE is not required for helpers that read tournament/organization
-- data or for trigger functions. Keep authenticated/service callers working.
REVOKE EXECUTE ON FUNCTION public.fixture_candidate_penalty(uuid, uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.padeliq_opponent_repeat_penalty(uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.padeliq_partner_repeat_penalty(uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.touch_match_player_stats() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.validate_match_participants() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.fixture_candidate_penalty(uuid, uuid, uuid, uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.padeliq_opponent_repeat_penalty(uuid, uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.padeliq_partner_repeat_penalty(uuid, uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_updated_at() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.touch_match_player_stats() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validate_match_participants() TO authenticated, service_role;
