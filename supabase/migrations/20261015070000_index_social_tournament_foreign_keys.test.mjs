import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261015070000_index_social_tournament_foreign_keys.sql", import.meta.url),
  "utf8",
);

const expectedIndexes = [
  "idx_comment_votes_user_id",
  "idx_comments_author_id",
  "idx_comments_moderated_by",
  "idx_comments_organization_id",
  "idx_comments_tournament_id",
  "idx_competition_notifications_organization_id",
  "idx_competition_notifications_tournament_id",
  "idx_tournament_points_tournament_category_id",
  "idx_tournament_points_tournament_id",
  "idx_tournament_seeds_player_id",
];

test("migration adds all audited social and tournament FK indexes repeat-safely", () => {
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
