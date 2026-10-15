import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261015050000_index_banner_analytics_foreign_keys.sql", import.meta.url),
  "utf8",
);

const expectedIndexes = [
  "idx_banner_clicks_banner_id",
  "idx_banner_clicks_club_id",
  "idx_banner_clicks_user_id",
  "idx_banner_impressions_banner_id",
  "idx_banner_impressions_club_id",
  "idx_banner_impressions_user_id",
  "idx_banners_ad_spot_id",
  "idx_banners_sponsor_id",
];

test("migration adds all expected banner analytics FK indexes repeat-safely", () => {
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
