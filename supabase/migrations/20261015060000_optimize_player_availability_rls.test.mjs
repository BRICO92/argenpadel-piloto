import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(join(here, "20261015060000_optimize_player_availability_rls.sql"), "utf8");
const executableSql = sql.replace(/--.*$/gm, "");

test("optimizes only the self-availability RLS policy", () => {
  assert.match(executableSql, /DROP POLICY IF EXISTS availability_self ON public\.player_availability/i);
  assert.match(executableSql, /CREATE POLICY availability_self\s+ON public\.player_availability/i);
  assert.match(executableSql, /AS PERMISSIVE\s+FOR ALL\s+TO public/i);
  assert.match(executableSql, /USING\s*\(player_id\s*=\s*\(SELECT auth\.uid\(\)\)\)/i);
  assert.match(executableSql, /WITH CHECK\s*\(player_id\s*=\s*\(SELECT auth\.uid\(\)\)\)/i);
  assert.equal((executableSql.match(/CREATE POLICY/gi) ?? []).length, 1);
  assert.equal((executableSql.match(/DROP POLICY/gi) ?? []).length, 1);
});

test("does not alter table data, grants, schema, or other policies", () => {
  assert.doesNotMatch(executableSql, /\b(TRUNCATE|DELETE|UPDATE|ALTER\s+TABLE|GRANT|REVOKE|CREATE\s+INDEX|DROP\s+TABLE)\b/i);
  assert.doesNotMatch(executableSql, /auth\.user_metadata|user_metadata/i);
  assert.equal((executableSql.match(/auth\.uid\(\)/gi) ?? []).length, 2);
});
