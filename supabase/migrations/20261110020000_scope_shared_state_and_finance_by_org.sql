-- Establish organization ownership for legacy shared state and financial data.
-- This migration intentionally aborts if legacy rows exist: assigning those
-- rows to an organization without a verified owner would create a data leak.
DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM public.app_shared_state)
     OR EXISTS (SELECT 1 FROM public.financial_transactions)
     OR EXISTS (SELECT 1 FROM public.club_financial_config)
     OR EXISTS (SELECT 1 FROM public.cash_closings)
     OR EXISTS (SELECT 1 FROM public.gallery_photos) THEN
    RAISE EXCEPTION
      'Organization scoping migration requires an explicit, audited backfill; legacy rows were found';
  END IF;
END;
$preflight$;

-- A tournament ID must identify one organization unambiguously.
CREATE UNIQUE INDEX IF NOT EXISTS tournaments_id_organization_id_uidx
  ON public.tournaments (id, organization_id);

ALTER TABLE public.app_shared_state
  ADD COLUMN organization_id uuid NOT NULL
  REFERENCES public.organizations(id) ON DELETE RESTRICT;

ALTER TABLE public.app_shared_state
  DROP CONSTRAINT app_shared_state_pkey,
  ADD CONSTRAINT app_shared_state_pkey
    PRIMARY KEY (organization_id, state_key);

ALTER TABLE public.financial_transactions
  ADD COLUMN organization_id uuid NOT NULL
  REFERENCES public.organizations(id) ON DELETE RESTRICT;

-- A globally unique source_key would make unrelated clubs collide.
-- Re-key idempotency by tenant after the organization_id column exists.
DROP INDEX IF EXISTS public.financial_transactions_source_key_uidx;
CREATE UNIQUE INDEX financial_transactions_org_source_key_uidx
  ON public.financial_transactions (organization_id, source_key);

ALTER TABLE public.financial_transactions
  ADD CONSTRAINT financial_transactions_tournament_org_fkey
  FOREIGN KEY (tournament_id, organization_id)
  REFERENCES public.tournaments(id, organization_id)
  ON DELETE RESTRICT;

ALTER TABLE public.club_financial_config
  ADD COLUMN organization_id uuid NOT NULL
  REFERENCES public.organizations(id) ON DELETE RESTRICT;

ALTER TABLE public.club_financial_config
  DROP CONSTRAINT club_financial_config_singleton_key_key;

ALTER TABLE public.club_financial_config
  ADD CONSTRAINT club_financial_config_org_singleton_key
  UNIQUE (organization_id, singleton_key);

ALTER TABLE public.cash_closings
  ADD COLUMN organization_id uuid NOT NULL
  REFERENCES public.organizations(id) ON DELETE RESTRICT;

-- Gallery records are tenant-owned too. The preflight above refuses to guess
-- which club owns any legacy photo; the current live table was verified empty.
ALTER TABLE public.gallery_photos
  ADD COLUMN organization_id uuid NOT NULL
  REFERENCES public.organizations(id) ON DELETE RESTRICT;
CREATE INDEX gallery_photos_organization_active_created_idx
  ON public.gallery_photos (organization_id, created_at DESC)
  WHERE active IS TRUE;
DROP POLICY IF EXISTS gallery_public_read ON public.gallery_photos;
DROP POLICY IF EXISTS gallery_public_read_org ON public.gallery_photos;
REVOKE SELECT ON public.gallery_photos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.gallery_photos TO service_role;

CREATE INDEX app_shared_state_org_updated_idx
  ON public.app_shared_state (organization_id, updated_at DESC);
CREATE INDEX financial_transactions_organization_date_idx
  ON public.financial_transactions (organization_id, transaction_date DESC);
-- source_type/source_id are stored as transaction provenance, but the
-- current application resolves idempotency through (organization_id, source_key)
-- and does not filter database reads by source_type/source_id. Do not replace
-- the old global source_type index with a speculative tenant-first index.
-- Add one only when a real server-side source lookup is introduced.
-- The application currently inserts a cash closing and returns that row,
-- but has no organization-scoped history/list/filter query. cash_closings
-- has no foreign-key lookup requirement. Do not replace the legacy date index
-- with another speculative index; add one only when a real read path exists.


-- Tenant-first date access path for tournament listings. The previous
-- global date index did not lead with organization_id and was less selective
-- for the normal tenant-scoped access pattern.
DROP INDEX IF EXISTS public.idx_tournaments_dates;
CREATE INDEX tournaments_organization_dates_idx
  ON public.tournaments (organization_id, starts_at, ends_at);

-- Tenant-scoped composite indexes replace the old single-column access paths.
-- All current application queries filter financial/cash data by organization.
DROP INDEX IF EXISTS public.financial_transactions_transaction_date_idx;
DROP INDEX IF EXISTS public.financial_transactions_source_type_idx;
DROP INDEX IF EXISTS public.cash_closings_date_idx;

-- Remove global/admin-claim policies. Organization membership is the sole
-- tenant authorization boundary; user-editable metadata is never consulted.
-- Remove every historical permissive policy name, including policies that
-- may survive from older deployments. RLS policies are OR-combined, so leaving
-- even one legacy SELECT policy would defeat organization isolation.
DROP POLICY IF EXISTS app_shared_state_read ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_read_recurring_admin ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_insert ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_update ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_insert_admin ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_admin_insert ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_update_admin ON public.app_shared_state;
DROP POLICY IF EXISTS app_shared_state_admin_update ON public.app_shared_state;
CREATE POLICY app_shared_state_org_admin_read
  ON public.app_shared_state FOR SELECT TO authenticated
  USING ((SELECT private.can_manage_org(organization_id)));
CREATE POLICY app_shared_state_org_admin_insert
  ON public.app_shared_state FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.can_manage_org(organization_id)));
CREATE POLICY app_shared_state_org_admin_update
  ON public.app_shared_state FOR UPDATE TO authenticated
  USING ((SELECT private.can_manage_org(organization_id)))
  WITH CHECK ((SELECT private.can_manage_org(organization_id)));
DROP POLICY IF EXISTS financial_transactions_read ON public.financial_transactions;
DROP POLICY IF EXISTS financial_transactions_write ON public.financial_transactions;
CREATE POLICY financial_transactions_org_manage
  ON public.financial_transactions FOR ALL TO authenticated
  USING ((SELECT private.can_manage_org(organization_id)))
  WITH CHECK ((SELECT private.can_manage_org(organization_id)));

DROP POLICY IF EXISTS club_financial_config_read ON public.club_financial_config;
DROP POLICY IF EXISTS club_financial_config_write ON public.club_financial_config;
CREATE POLICY club_financial_config_org_manage
  ON public.club_financial_config FOR ALL TO authenticated
  USING ((SELECT private.can_manage_org(organization_id)))
  WITH CHECK ((SELECT private.can_manage_org(organization_id)));

DROP POLICY IF EXISTS cash_closings_read ON public.cash_closings;
DROP POLICY IF EXISTS cash_closings_write ON public.cash_closings;
CREATE POLICY cash_closings_org_manage
  ON public.cash_closings FOR ALL TO authenticated
  USING ((SELECT private.can_manage_org(organization_id)))
  WITH CHECK ((SELECT private.can_manage_org(organization_id)));

-- No anonymous access to operational or financial state. Authenticated users
-- receive table privileges, but RLS limits every row to their managed orgs.
REVOKE ALL ON public.app_shared_state,
  public.financial_transactions,
  public.club_financial_config,
  public.cash_closings
FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE ON public.app_shared_state TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_transactions,
  public.club_financial_config,
  public.cash_closings
TO authenticated;

-- Narrow legacy tournament mutation policies to signed-in users. The
-- membership predicate remains the tenant boundary; public tournament reads
-- are intentionally preserved by tournament_public_read.
ALTER POLICY tournaments_delete_manage ON public.tournaments TO authenticated;
ALTER POLICY tournaments_insert_manage ON public.tournaments TO authenticated;
ALTER POLICY tournaments_update_manage ON public.tournaments TO authenticated;

-- Administrators must be able to read DRAFT tournaments in their own tenant.
-- The existing public policy intentionally exposes only non-DRAFT tournaments.
DROP POLICY IF EXISTS tournament_public_read ON public.tournaments;
REVOKE SELECT ON public.tournaments FROM PUBLIC, anon;
DROP POLICY IF EXISTS tournaments_org_manage_read ON public.tournaments;
CREATE POLICY tournaments_org_manage_read
  ON public.tournaments FOR SELECT TO authenticated
  USING ((SELECT private.can_manage_org(organization_id)));

-- Payment method is currently consumed only after the bounded transaction read;
-- the application does not filter/order database queries by this column.
-- Avoid maintaining a write-amplifying single-column index without a query path.
DROP INDEX IF EXISTS public.financial_transactions_payment_method_idx;
