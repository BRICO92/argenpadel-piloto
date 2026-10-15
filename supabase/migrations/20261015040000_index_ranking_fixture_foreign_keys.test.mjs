import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261015040000_index_ranking_fixture_foreign_keys.sql", import.meta.url),
  "utf8",
);

const expectedIndexes = [
  "idx_elo_history_elo_rating_id",
  "idx_elo_history_modality_id",
  "idx_elo_ratings_current_category_id",
  "idx_elo_ratings_last_calculated_match_id",
  "idx_elo_ratings_modality_id",
  "idx_fixture_generations_generated_by",
  "idx_player_modalities_modality_id",
  "idx_teams_registration_id",
];

test("migration adds all expected ranking and fixture FK indexes repeat-safely", () => {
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
