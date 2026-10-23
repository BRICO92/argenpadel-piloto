import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261023080000_remove_redundant_cash_closings_read_policy.sql", import.meta.url),
  "utf8",
);
const sql = migration.replace(/--.*$/gm, "");

test("removes only the redundant cash_closings SELECT policy", () => {
  assert.match(sql, /DROP POLICY IF EXISTS cash_closings_read ON public\.cash_closings/i);
  assert.equal((sql.match(/DROP POLICY/gi) ?? []).length, 1);
  assert.doesNotMatch(sql, /CREATE POLICY/i);
});

test("does not change grants, schema, data, or the admin write policy", () => {
  assert.doesNotMatch(sql, /GRANT|REVOKE|ALTER TABLE|TRUNCATE|DELETE FROM|UPDATE public\./i);
  assert.doesNotMatch(sql, /cash_closings_write/i);
  assert.ok(sql.trimStart().startsWith("BEGIN;"));
  assert.ok(sql.trimEnd().endsWith("COMMIT;"));
});

test("documents why SELECT authorization remains equivalent", () => {
  assert.match(migration, /cash_closings_write already applies to ALL commands/i);
  assert.match(migration, /identical admin-role predicate/i);
});
