import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261015030000_index_match_workflow_foreign_keys.sql", import.meta.url),
  "utf8",
);

const expectedIndexes = [
  "idx_match_replacement_requests_match_id",
  "idx_match_replacement_requests_missing_player_id",
  "idx_match_replacement_requests_replacement_player_id",
  "idx_match_replacement_requests_requested_by",
  "idx_match_reschedules_match_id",
  "idx_match_reschedules_requested_by",
  "idx_match_reschedules_approved_by",
  "idx_competition_notifications_match_id",
];

test("migration adds all expected match workflow FK indexes repeat-safely", () => {
  for (const name of expectedIndexes) {
    assert.match(migration, new RegExp("CREATE\\s+INDEX\\s+IF\\s+NOT\\s+EXISTS\\s+" + name, "i"));
  }
  assert.equal((migration.match(/CREATE\\s+INDEX\\s+IF\\s+NOT\\s+EXISTS/gi) ?? []).length, expectedIndexes.length);
});

test("migration is additive and does not alter data or access controls", () => {
  assert.doesNotMatch(migration, /\\b(DROP|TRUNCATE|DELETE|UPDATE|ALTER\\s+TABLE)\\b/i);
  assert.doesNotMatch(migration, /\\b(GRANT|REVOKE|CREATE\\s+POLICY|DROP\\s+POLICY)\\b/i);
});
