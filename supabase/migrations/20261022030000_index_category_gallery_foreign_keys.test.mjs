import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261022030000_index_category_gallery_foreign_keys.sql", import.meta.url),
  "utf8",
);

const expectedIndexes = [
  "idx_category_promotions_confirmed_by",
  "idx_category_promotions_from_category_id",
  "idx_category_promotions_modality_id",
  "idx_category_promotions_to_category_id",
  "idx_category_promotions_user_id",
  "idx_category_thresholds_category_id",
  "idx_photo_album_items_photo_id",
  "idx_photo_albums_cover_photo_id",
];

test("migration covers all audited category and gallery foreign keys", () => {
  for (const name of expectedIndexes) {
    assert.ok(migration.includes("CREATE INDEX IF NOT EXISTS " + name), "missing index: " + name);
  }
  assert.equal(
    migration.split("CREATE INDEX IF NOT EXISTS ").length - 1,
    expectedIndexes.length,
  );
});

test("migration is additive and leaves data and access policies untouched", () => {
  assert.doesNotMatch(migration, /\b(DROP|TRUNCATE|DELETE|UPDATE|ALTER\s+TABLE)\b/i);
  assert.doesNotMatch(migration, /\b(GRANT|REVOKE|CREATE\s+POLICY|DROP\s+POLICY)\b/i);
});
