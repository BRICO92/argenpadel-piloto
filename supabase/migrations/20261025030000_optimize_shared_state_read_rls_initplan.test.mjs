import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261025030000_optimize_shared_state_read_rls_initplan.sql", import.meta.url),
  "utf8",
);

test("shared-state read policy uses initplans for auth helpers", () => {
  assert.match(sql, /DROP POLICY IF EXISTS app_shared_state_read ON public\.app_shared_state/i);
  assert.match(sql, /CREATE POLICY app_shared_state_read[\s\S]*?FOR SELECT TO anon, authenticated/i);
  assert.match(sql, /state_key <> 'recurring_bookings'/i);
  assert.match(sql, /state_key = 'recurring_bookings'[\s\S]*?\(SELECT auth\.role\(\)\) = 'authenticated'[\s\S]*?\(SELECT auth\.jwt\(\)\)/i);
  assert.doesNotMatch(sql, /(?<!SELECT )auth\.role\(\)/i);
  assert.doesNotMatch(sql, /FOR INSERT|FOR UPDATE|FOR DELETE|DROP TABLE|TRUNCATE/i);
});
