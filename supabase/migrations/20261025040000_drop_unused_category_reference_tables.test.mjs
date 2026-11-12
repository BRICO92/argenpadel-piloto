import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261024222743_drop_unused_category_reference_tables.sql", import.meta.url),
  "utf8",
);
const statements = sql.replace(/^\s*--.*$/gm, "");

test("drops only the two unused and empty category reference tables", () => {
  assert.match(statements, /DROP TABLE IF EXISTS public\.category_promotions\s*;/i);
  assert.match(statements, /DROP TABLE IF EXISTS public\.category_thresholds\s*;/i);
  assert.equal((statements.match(/DROP TABLE IF EXISTS/gi) ?? []).length, 2);
  assert.doesNotMatch(statements, /CASCADE|TRUNCATE|DELETE FROM|DROP SCHEMA/i);
});
