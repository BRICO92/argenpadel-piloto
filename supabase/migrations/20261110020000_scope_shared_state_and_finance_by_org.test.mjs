import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261110020000_scope_shared_state_and_finance_by_org.sql", import.meta.url),
  "utf8",
);
const normalized = sql.replace(/\s+/g, " ").toLowerCase();

test("tenant foundation refuses to guess ownership of legacy rows", () => {
  const preflight = sql.match(/DO \$preflight\$([\s\S]*?)\$preflight\$;/i)?.[1];
  assert.ok(preflight, "migration must include an explicit legacy-data preflight");
  const compact = preflight.replace(/\s+/g, " ").toLowerCase();
  for (const table of ["app_shared_state", "financial_transactions", "club_financial_config", "cash_closings", "gallery_photos"]) {
    assert.ok(compact.includes(`exists (select 1 from public.${table})`), `preflight must refuse to proceed when legacy rows exist in ${table}`);
  }
  assert.match(preflight, /RAISE EXCEPTION/i);
  assert.match(sql, /explicit, audited backfill/i);
});

test("shared state is keyed by organization and state key", () => {
  assert.match(sql, /ADD COLUMN organization_id uuid NOT NULL[\s\S]*REFERENCES public\.organizations/i);
  assert.match(sql, /PRIMARY KEY \(organization_id, state_key\)/i);
  assert.match(sql, /app_shared_state_org_admin_read[\s\S]*private\.can_manage_org\(organization_id\)/i);
  assert.match(sql, /app_shared_state_org_admin_update[\s\S]*WITH CHECK[\s\S]*private\.can_manage_org\(organization_id\)/i);
});

test("financial tables enforce tenant ownership and tournament consistency", () => {
  for (const table of ["financial_transactions", "club_financial_config", "cash_closings"]) {
    assert.ok(normalized.includes(`alter table public.${table} add column organization_id uuid not null`), `${table} must have a non-null organization_id`);
    assert.ok(normalized.includes(`create policy ${table}_org_manage`), `${table} must have a tenant policy`);
  }
  assert.match(sql, /FOREIGN KEY \(tournament_id, organization_id\)[\s\S]*REFERENCES public\.tournaments\(id, organization_id\)/i);
  assert.match(sql, /UNIQUE \(organization_id, singleton_key\)/i);
});

test("anonymous access is revoked and no global JWT admin claim is trusted", () => {
  assert.match(sql, /REVOKE ALL ON[\s\S]*FROM PUBLIC, anon/i);
  assert.match(sql, /GRANT SELECT, INSERT, UPDATE, DELETE[\s\S]*TO authenticated/i);
  assert.doesNotMatch(sql, /auth\.jwt\(\)|app_metadata|SECURITY DEFINER|CASCADE|TRUNCATE/i);
});

test("organization policies remove all historical permissive cross-tenant reads", () => {
  for (const policy of [
    "app_shared_state_read",
    "app_shared_state_read_recurring_admin",
    "app_shared_state_insert",
    "app_shared_state_update",
    "app_shared_state_insert_admin",
    "app_shared_state_admin_insert",
    "app_shared_state_update_admin",
    "app_shared_state_admin_update",
    "financial_transactions_read",
    "club_financial_config_read",
    "cash_closings_read",
  ]) {
    assert.ok(normalized.includes(`drop policy if exists ${policy} on public.`), `legacy policy ${policy} must be removed before tenant policies are installed`);
  }
  for (const table of ["financial_transactions", "club_financial_config", "cash_closings"]) {
    assert.ok(normalized.includes(`create policy ${table}_org_manage on public.${table} for all to authenticated`));
  }
});

test("raw public tournament reads are removed and only tenant admins can read the table", () => {
  assert.match(sql, /DROP POLICY IF EXISTS tournament_public_read ON public\.tournaments/i);
  assert.match(sql, /REVOKE SELECT ON public\.tournaments FROM PUBLIC, anon/i);
  assert.match(sql, /CREATE POLICY tournaments_org_manage_read[\s\S]*FOR SELECT TO authenticated[\s\S]*private\.can_manage_org\(organization_id\)/i);
});

test("tournament mutation policies are not executable by anonymous users", () => {
  for (const policy of ["tournaments_delete_manage", "tournaments_insert_manage", "tournaments_update_manage"]) {
    assert.ok(normalized.includes(`alter policy ${policy} on public.tournaments to authenticated`), `legacy mutation policy ${policy} must be restricted to authenticated users`);
  }
});

test("tenant-scoped indexes replace obsolete global financial lookup indexes", () => {
  assert.match(sql, /financial_transactions_organization_date_idx[\s\S]*organization_id, transaction_date DESC/i);
  assert.doesNotMatch(sql, /CREATE INDEX[^;]*financial_transactions_org_source_lookup_idx/i);
  assert.match(sql, /does not filter database reads by source_type\/source_id/i);
  assert.doesNotMatch(sql, /CREATE INDEX[^;]*cash_closings_organization_date_idx/i);
  assert.match(sql, /do not replace the legacy date index[\s\S]*?with another speculative index/i);
  assert.match(sql, /DROP INDEX IF EXISTS public\.financial_transactions_transaction_date_idx/i);
  assert.match(sql, /DROP INDEX IF EXISTS public\.financial_transactions_source_type_idx/i);
  assert.match(sql, /DROP INDEX IF EXISTS public\.cash_closings_date_idx/i);
});


test("gallery photos are tenant-owned and are only readable through the trusted public read service", () => {
  assert.match(sql, /ALTER TABLE public\.gallery_photos[\s\S]*ADD COLUMN organization_id uuid NOT NULL[\s\S]*REFERENCES public\.organizations\(id\)/i);
  assert.match(sql, /DROP POLICY IF EXISTS gallery_public_read ON public\.gallery_photos/i);
  assert.doesNotMatch(sql, /REVOKE ALL ON public\.gallery_photos FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /DROP POLICY IF EXISTS gallery_public_read_org ON public\.gallery_photos/i);
  assert.match(sql, /REVOKE SELECT ON public\.gallery_photos FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /GRANT SELECT ON public\.gallery_photos TO service_role/i);
  assert.match(sql, /gallery_photos_organization_active_created_idx[\s\S]*organization_id, created_at DESC/i);
});


test("unused payment-method lookup index is removed because the UI filters the bounded result in memory", () => {
  assert.ok(normalized.includes("drop index if exists public.financial_transactions_payment_method_idx"));
});


test("the tenant-scoped unique key also covers organization-only lookups without a duplicate index", () => {
  assert.match(sql, /UNIQUE \(organization_id, singleton_key\)/i);
  assert.doesNotMatch(sql, /CREATE INDEX[^;]*club_financial_config_organization_idx/i);
});
