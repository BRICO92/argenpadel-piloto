import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(join(here, "20261015060000_optimize_player_availability_rls.sql"), "utf8");

test("optimizes only the self-availability RLS policy", () => {
  assert.match(sql, /DROP POLICY IF EXISTS availability_self ON public\.player_availability/i);
  assert.match(sql, /CREATE POLICY availability_self\s+ON public\.player_availability/i);
  assert.match(sql, /AS PERMISSIVE\s+FOR ALL\s+TO public/i);
  assert.match(sql, /USING\s*\(player_id\s*=\s*\(SELECT auth\.uid\(\)\)\)/i);
  assert.match(sql, /WITH CHECK\s*\(player_id\s*=\s*\(SELECT auth\.uid\(\)\)\)/i);
  assert.equal((sql.match(/CREATE POLICY/gi) ?? []).length, 1);
  assert.equal((sql.match(/DROP POLICY/gi) ?? []).length, 1);
});

test("does not alter table data, grants, schema, or other policies", () => {
  assert.doesNotMatch(sql, /\b(TRUNCATE|DELETE|UPDATE|ALTER\s+TABLE|GRANT|REVOKE|CREATE\s+INDEX|DROP\s+TABLE)\b/i);
  assert.doesNotMatch(sql, /auth\.user_metadata|user_metadata/i);
  assert.equal((sql.match(/auth\.uid\(\)/gi) ?? []).length, 2);
});
