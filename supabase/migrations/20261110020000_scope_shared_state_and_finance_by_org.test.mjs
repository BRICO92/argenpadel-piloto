import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("./20261110030000_org_scoped_shared_state_rpcs.sql", import.meta.url), "utf8");

test("shared-state RPCs require database-verified organization management", () => {
  assert.match(sql, /p_organization_id uuid[\s\S]*private\.can_manage_org\(p_organization_id\)/i);
  assert.match(sql, /SECURITY INVOKER/i);
  assert.match(sql, /SET row_security = on/i);
  assert.match(sql, /SET search_path = public, pg_temp/i);
  assert.doesNotMatch(sql, /auth\.jwt\(\).*role|app_metadata/i);
});

test("shared-state RPCs write with the organization composite key", () => {
  assert.match(sql, /INSERT INTO public\.app_shared_state \(organization_id, state_key, data, updated_at\)/i);
  assert.match(sql, /ON CONFLICT \(organization_id, state_key\) DO UPDATE/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.persist_app_shared_state_batch\(uuid, jsonb\) FROM PUBLIC, anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.persist_app_shared_state_batch\(uuid, jsonb\) TO authenticated/i);
});

test("legacy global RPC signatures are removed", () => {
  assert.match(sql, /DROP FUNCTION IF EXISTS public\.persist_app_shared_state_batch\(jsonb\)/i);
  assert.match(sql, /DROP FUNCTION IF EXISTS public\.create_tournament_transaction\(text, jsonb\)/i);
});


test("financial idempotency keys are unique within, not across, organizations", () => {
  const tenantMigration = readFileSync(new URL("./20261110020000_scope_shared_state_and_finance_by_org.sql", import.meta.url), "utf8");
  assert.match(tenantMigration, /DROP INDEX IF EXISTS public\.financial_transactions_source_key_uidx/i);
  assert.match(tenantMigration, /CREATE UNIQUE INDEX financial_transactions_org_source_key_uidx\s+ON public\.financial_transactions\s*\(organization_id, source_key\);/i);
});


test("organization managers can read their own draft tournaments", () => {
  assert.match(sql, /CREATE POLICY tournaments_org_manage_read[\s\S]*FOR SELECT TO authenticated[\s\S]*private\.can_manage_org\(organization_id\)/i);
});
