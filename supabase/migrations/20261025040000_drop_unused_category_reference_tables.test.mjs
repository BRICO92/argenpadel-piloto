import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261025040000_drop_unused_category_reference_tables.sql", import.meta.url),
  "utf8",
);

test("drops only the two unused and empty category reference tables", () => {
  assert.match(sql, /DROP TABLE IF EXISTS public\.category_promotions\s*;/i);
  assert.match(sql, /DROP TABLE IF EXISTS public\.category_thresholds\s*;/i);
  assert.equal((sql.match(/DROP TABLE IF EXISTS/gi) ?? []).length, 2);
  assert.doesNotMatch(sql, /CASCADE|TRUNCATE|DELETE FROM|DROP SCHEMA/i);
});
