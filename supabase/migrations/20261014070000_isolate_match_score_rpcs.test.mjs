import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(join(here, '20261014070000_isolate_match_score_rpcs.sql'), 'utf8');

test('moves all four SECURITY DEFINER implementations into the private schema', () => {
  for (const signature of [
    'public.generate_tournament_sessions(uuid, date, integer, integer) SET SCHEMA private',
    'public.lock_match_score(uuid, uuid) SET SCHEMA private',
    'public.record_match_point(uuid, public.match_side, uuid) SET SCHEMA private',
    'public.undo_last_match_point(uuid) SET SCHEMA private',
  ]) assert.ok(sql.includes(signature), `missing move: ${signature}`);
});

test('keeps exposed public RPC wrappers SECURITY INVOKER', () => {
  assert.equal((sql.match(/^\\s*SECURITY INVOKER\\s*$/gm) ?? []).length, 4);
  for (const name of ['generate_tournament_sessions', 'lock_match_score', 'record_match_point', 'undo_last_match_point']) {
    assert.ok(sql.includes(`CREATE FUNCTION public.${name}(`), `missing public wrapper: ${name}`);
    assert.ok(sql.includes(`SELECT private.${name}(`), `wrapper must delegate to private implementation: ${name}`);
  }
});

test('limits execution grants to authenticated users for both layers', () => {
  assert.equal((sql.match(/REVOKE ALL ON FUNCTION private\./g) ?? []).length, 4);
  assert.equal((sql.match(/REVOKE ALL ON FUNCTION public\./g) ?? []).length, 4);
  assert.equal((sql.match(/GRANT EXECUTE ON FUNCTION private\./g) ?? []).length, 4);
  assert.equal((sql.match(/GRANT EXECUTE ON FUNCTION public\./g) ?? []).length, 4);
});

test('preserves explicit safe search_path on all public wrappers', () => {
  assert.equal((sql.match(/SET search_path TO 'public', 'pg_temp'/g) ?? []).length, 4);
});
