import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261025030000_optimize_shared_state_read_rls_initplan.sql", import.meta.url),
  "utf8",
);
const policy = sql.slice(sql.indexOf("CREATE POLICY"));

test("shared-state read policy uses initplans for auth helpers", () => {
  assert.match(policy, /CREATE POLICY app_shared_state_read[\s\S]*?FOR SELECT TO anon, authenticated/i);
  assert.match(policy, /state_key <> 'recurring_bookings'/i);
  assert.match(policy, /state_key = 'recurring_bookings'[\s\S]*?\(SELECT auth\.role\(\)\) = 'authenticated'[\s\S]*?\(SELECT auth\.jwt\(\)\)/i);
  assert.doesNotMatch(policy, /(?<!SELECT )auth\.role\(\)/i);
  assert.doesNotMatch(policy, /FOR INSERT|FOR UPDATE|FOR DELETE|DROP TABLE|TRUNCATE/i);
});
