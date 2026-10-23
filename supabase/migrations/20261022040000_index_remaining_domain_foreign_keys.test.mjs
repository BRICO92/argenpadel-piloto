import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("./20261022040000_index_remaining_domain_foreign_keys.sql", import.meta.url), "utf8");
const expectedIndexes = ["idx_photo_albums_organization_id","idx_photo_albums_tournament_id","idx_photos_match_id","idx_photos_organization_id","idx_photos_uploader_id","idx_player_availability_organization_id","idx_player_category_history_category_id","idx_player_category_history_modality_id","idx_player_category_history_previous_category_id","idx_player_category_history_user_id","idx_ranking_snapshots_category_id","idx_registrations_approved_by","idx_registrations_captain_id","idx_sponsors_organization_id","idx_subscriptions_organization_id","idx_subscriptions_plan_id","idx_tournament_categories_category_id","idx_tournament_categories_modality_id","idx_tournament_opponent_history_player_a_id","idx_tournament_opponent_history_player_b_id","idx_tournament_pair_history_player_a_id","idx_tournament_pair_history_player_b_id","idx_tournaments_created_by","idx_tournaments_series_id"];

test("migration covers all 24 remaining audited foreign keys", () => {
  for (const name of expectedIndexes) {
    assert.ok(migration.includes("CREATE INDEX IF NOT EXISTS " + name), "missing index: " + name);
  }
  assert.equal(migration.split("CREATE INDEX IF NOT EXISTS ").length - 1, expectedIndexes.length);
});

test("migration is additive and leaves data, constraints, and access policies untouched", () => {
  const forbiddenSql = /\bDROP\b|\bTRUNCATE\b|\bDELETE\b|\bUPDATE\b|\bALTER\s+TABLE\b|\bGRANT\b|\bREVOKE\b|\bCREATE\s+POLICY\b/i;
  assert.equal(forbiddenSql.test(migration), false, "migration contains a destructive or access-control statement");
});

test("destructive-statement guard is case-insensitive", () => {
  const forbiddenSql = /\bDROP\b|\bTRUNCATE\b|\bDELETE\b|\bUPDATE\b|\bALTER\s+TABLE\b|\bGRANT\b|\bREVOKE\b|\bCREATE\s+POLICY\b/i;
  for (const statement of ["drop table example", "delete from example", "alter table example", "grant select on example to anon", "create policy example"]) {
    assert.equal(forbiddenSql.test(statement), true, "guard failed to detect: " + statement);
  }
});
