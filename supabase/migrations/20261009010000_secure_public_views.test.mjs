import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sql = await readFile(new URL('./20261009010000_secure_public_views.sql', import.meta.url), 'utf8');

test('public ranking and standings views use invoker security', () => {
  assert.match(sql, /ALTER\s+VIEW\s+public\.public_player_ranking\s+SET\s*\(\s*security_invoker\s*=\s*true\s*\)/i);
  assert.match(sql, /ALTER\s+VIEW\s+public\.public_tournament_standings\s+SET\s*\(\s*security_invoker\s*=\s*true\s*\)/i);
});
