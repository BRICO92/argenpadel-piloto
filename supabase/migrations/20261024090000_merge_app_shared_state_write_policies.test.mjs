import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('./20261024090000_merge_app_shared_state_write_policies.sql', import.meta.url), 'utf8');

test('merges app_shared_state write policies without changing key authorization', () => {
  assert.match(sql, /DROP POLICY IF EXISTS app_shared_state_admin_insert/);
  assert.match(sql, /DROP POLICY IF EXISTS app_shared_state_insert/);
  assert.match(sql, /CREATE POLICY app_shared_state_insert\s+ON public\.app_shared_state\s+FOR INSERT TO anon, authenticated/i);
  assert.match(sql, /DROP POLICY IF EXISTS app_shared_state_admin_update/);
  assert.match(sql, /DROP POLICY IF EXISTS app_shared_state_update/);
  assert.match(sql, /CREATE POLICY app_shared_state_update\s+ON public\.app_shared_state\s+FOR UPDATE TO anon, authenticated/i);
  assert.equal((sql.match(/state_key = ANY \(ARRAY\['court_slots'::text, 'recurring_bookings'::text\]\)/g) ?? []).length, 3);
  assert.equal((sql.match(/state_key <> ALL \(ARRAY\['court_slots'::text, 'recurring_bookings'::text\]\)/g) ?? []).length, 3);
  assert.equal((sql.match(/'role'\) = 'admin'/g) ?? []).length, 3);
  assert.match(sql, /WITH CHECK/);
  assert.doesNotMatch(sql, /FOR ALL|\bGRANT\b|\bREVOKE\b|\bDELETE FROM\b|\bTRUNCATE\b/i);
  assert.doesNotMatch(sql, /app_shared_state_read/);
});