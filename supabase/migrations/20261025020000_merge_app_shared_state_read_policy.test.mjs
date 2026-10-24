import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261025020000_merge_app_shared_state_read_policy.sql", import.meta.url),
  "utf8",
);

test("merges shared-state SELECT rules into one policy without exposing recurring bookings", () => {
  assert.match(sql, /DROP POLICY IF EXISTS app_shared_state_read_recurring_admin/i);
  assert.match(sql, /DROP POLICY IF EXISTS app_shared_state_read ON public\.app_shared_state/i);
  assert.match(sql, /CREATE POLICY app_shared_state_read[\s\S]*?FOR SELECT TO anon, authenticated/i);
  assert.match(sql, /state_key <> 'recurring_bookings'/i);
  assert.match(sql, /state_key = 'recurring_bookings'[\s\S]*?auth\.role\(\) = 'authenticated'[\s\S]*?role'\) = 'admin'/i);
  assert.equal((sql.match(/CREATE POLICY[^;]*FOR SELECT/gi) ?? []).length, 1);
  assert.doesNotMatch(sql, /FOR INSERT|FOR UPDATE|FOR DELETE|DROP TABLE|TRUNCATE/i);
});
