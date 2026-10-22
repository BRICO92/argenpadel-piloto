import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261022050000_optimize_auth_rls_initplans.sql", import.meta.url),
  "utf8",
);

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

test("migration optimizes all 17 audited auth RLS policies", () => {
  for (const name of expectedPolicies) {
    assert.ok(migration.includes("ALTER POLICY " + name), "missing policy alteration: " + name);
  }
  assert.equal(
    migration.split("ALTER POLICY ").length - 1,
    expectedPolicies.length,
  );
  assert.doesNotMatch(migration, /\bauth\.(uid|jwt)\s*\(\s*\)(?!\s*\))/i);
});

test("migration preserves restrictive ownership and admin checks", () => {
  assert.match(migration, /requested_by = \(SELECT auth\.uid\(\)\)/);
  assert.match(migration, /recipient_id = \(SELECT auth\.uid\(\)\)/);
  assert.match(migration, /user_id = \(SELECT auth\.uid\(\)\)/);
  assert.match(migration, /author_id = \(SELECT auth\.uid\(\)\)/);
  assert.match(migration, /\(SELECT auth\.jwt\(\)\) -> 'app_metadata' ->> 'role'\) = 'admin'/);
});

test("migration alters policies only and does not change grants or data", () => {
  assert.doesNotMatch(migration, /\b(DROP|TRUNCATE|DELETE|UPDATE\s+public\.)\b/i);
  assert.doesNotMatch(migration, /\b(GRANT|REVOKE|CREATE\s+POLICY|DROP\s+POLICY)\b/i);
});
