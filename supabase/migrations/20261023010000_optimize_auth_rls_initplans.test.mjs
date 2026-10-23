import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("./20261023010000_optimize_auth_rls_initplans.sql", import.meta.url), "utf8");
const executableSql = migration.replace(/--.*$/gm, "");
const expectedPolicies = [
  "replacement_read_participant",
  "notifications_self",
  "notifications_mark_read",
  "profiles_update_self",
  "player_modalities_manage_self",
  "comments_insert_self",
  "comments_update_self_pending",
  "comment_votes_manage_self",
  "org_members_read",
  "club_financial_config_read",
  "club_financial_config_write",
  "financial_transactions_read",
  "financial_transactions_write",
  "cash_closings_read",
  "cash_closings_write",
  "app_shared_state_admin_insert",
  "app_shared_state_admin_update",
];

test("migration optimizes all 17 audited RLS policies", () => {
  for (const policy of expectedPolicies) {
    assert.ok(executableSql.includes("ALTER POLICY " + policy + " ON public."), "missing policy: " + policy);
  }
  assert.equal((executableSql.match(/ALTER POLICY /g) || []).length, expectedPolicies.length);
});

test("auth helper calls are wrapped in scalar SELECTs", () => {
  assert.match(executableSql, /\(SELECT auth\.uid\(\)\)/);
  assert.match(executableSql, /\(SELECT auth\.jwt\(\)\)/);
  assert.doesNotMatch(executableSql, /(?<!SELECT )auth\.uid\(\)/i);
  assert.doesNotMatch(executableSql, /(?<!SELECT )auth\.jwt\(\)/i);
});

test("migration does not change policy names, roles, data, or table structure", () => {
  const forbiddenSql = /\bDROP\b|\bTRUNCATE\b|\bDELETE\b|\bUPDATE\s+public\b|\bALTER\s+TABLE\b|\bGRANT\b|\bREVOKE\b|\bCREATE\s+POLICY\b/i;
  assert.equal(forbiddenSql.test(executableSql), false);
});
