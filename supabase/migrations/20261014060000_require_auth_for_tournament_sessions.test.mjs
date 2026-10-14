import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sql = await readFile(new URL('./20261014060000_require_auth_for_tournament_sessions.sql', import.meta.url), 'utf8');

test('tournament session SECURITY DEFINER RPC requires an authenticated Supabase user', () => {
  assert.match(sql, /IF\s+auth\.uid\(\)\s+IS\s+NULL\s+THEN\s+RAISE\s+EXCEPTION\s+'Authentication required';\s+END IF;/i);
});

test('authentication guard runs before organization authorization and any writes', () => {
  const authGuard = sql.indexOf("IF auth.uid() IS NULL THEN");
  const orgGuard = sql.indexOf("IF NOT private.can_manage_org(");
  const firstInsert = sql.indexOf("INSERT INTO public.tournament_sessions");
  assert.ok(authGuard >= 0, 'Missing explicit authentication guard');
  assert.ok(orgGuard > authGuard, 'Organization authorization must follow authentication');
  assert.ok(firstInsert > orgGuard, 'Database writes must follow both guards');
});

test('retains fixed search_path and organization-level authorization', () => {
  assert.match(sql, /SET search_path\s*=\s*public,\s*pg_temp/i);
  assert.match(sql, /private\.can_manage_org\(/);
  assert.match(sql, /RAISE EXCEPTION 'Not authorized'/);
});

test('retains the 1–52 week bound and idempotent session insertion', () => {
  assert.match(sql, /p_weeks\s*<\s*1\s+OR\s+p_weeks\s*>\s*52/);
  assert.match(sql, /ON CONFLICT\s*\(tournament_id,\s*week_number\)\s+DO NOTHING/i);
});
