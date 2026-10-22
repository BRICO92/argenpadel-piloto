import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261015080000_index_audit_billing_moderation_foreign_keys.sql", import.meta.url),
  "utf8",
);

const expectedIndexes = [
  "idx_audit_logs_actor_id",
  "idx_banners_organization_id",
  "idx_banners_tournament_id",
  "idx_invoices_organization_id",
  "idx_invoices_subscription_id",
  "idx_match_player_stats_updated_by",
  "idx_moderation_actions_moderation_id",
  "idx_moderation_actions_moderator_id",
  "idx_moderation_queue_assigned_to",
  "idx_moderation_queue_organization_id",
];

test("migration adds all audited audit, billing, and moderation FK indexes repeat-safely", () => {
  for (const name of expectedIndexes) {
    assert.ok(migration.includes("CREATE INDEX IF NOT EXISTS " + name), "missing index: " + name);
  }
  assert.equal(
    migration.split("CREATE INDEX IF NOT EXISTS ").length - 1,
    expectedIndexes.length,
  );
});

test("migration is additive and does not alter data or access controls", () => {
  assert.doesNotMatch(migration, /\b(DROP|TRUNCATE|DELETE|UPDATE|ALTER\s+TABLE)\b/i);
  assert.doesNotMatch(migration, /\b(GRANT|REVOKE|CREATE\s+POLICY|DROP\s+POLICY)\b/i);
});
