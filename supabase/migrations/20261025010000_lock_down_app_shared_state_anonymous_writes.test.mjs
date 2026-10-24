import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261025010000_lock_down_app_shared_state_anonymous_writes.sql", import.meta.url),
  "utf8",
);

test("shared state writes require an authenticated admin", () => {
  assert.match(sql, /CREATE POLICY app_shared_state_insert_admin[\s\S]*?FOR INSERT TO authenticated[\s\S]*?role'\) = 'admin'/i);
  assert.match(sql, /CREATE POLICY app_shared_state_update_admin[\s\S]*?FOR UPDATE TO authenticated[\s\S]*?role'\) = 'admin'[\s\S]*?WITH CHECK[\s\S]*?role'\) = 'admin'/i);
  assert.match(sql, /REVOKE INSERT, UPDATE, DELETE ON public\.app_shared_state FROM PUBLIC, anon/i);
  assert.match(sql, /REVOKE DELETE ON public\.app_shared_state FROM authenticated/i);
  assert.match(sql, /GRANT INSERT, UPDATE ON public\.app_shared_state TO authenticated/i);
  assert.doesNotMatch(sql, /FOR (?:INSERT|UPDATE) TO anon(?:,\s*authenticated)?/i);
});

test("recurring booking definitions are private but public court availability stays readable", () => {
  assert.match(sql, /CREATE POLICY app_shared_state_read[\s\S]*?FOR SELECT TO anon, authenticated[\s\S]*?USING \(state_key <> 'recurring_bookings'\)/i);
  assert.match(sql, /CREATE POLICY app_shared_state_read_recurring_admin[\s\S]*?FOR SELECT TO authenticated[\s\S]*?state_key = 'recurring_bookings'[\s\S]*?role'\) = 'admin'/i);
  assert.doesNotMatch(sql, /state_key <> 'court_slots'/i);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});
