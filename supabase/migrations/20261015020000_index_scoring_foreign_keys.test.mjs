import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(join(here, '20261015020000_index_scoring_foreign_keys.sql'), 'utf8');

const indexes = [
  ['americano_rounds', 'session_id'],
  ['fixture_violations', 'match_id'],
  ['fixture_violations', 'player_id'],
  ['fixture_violations', 'tournament_id'],
  ['match_live_points', 'server_player_id'],
  ['match_live_points', 'server_team_id'],
  ['match_players', 'team_id'],
  ['match_point_events', 'created_by'],
];

test('adds indexes for selected scoring and tournament-support foreign keys', () => {
  for (const [table, column] of indexes) {
    const name = 'idx_' + table + '_' + column;
    assert.match(
      sql,
      new RegExp('CREATE INDEX IF NOT EXISTS ' + name + ' ON public\\.' + table + ' \\(' + column + '\\)'),
      'missing index for ' + table + '.' + column,
    );
  }
});

test('migration is additive, repeat-safe, and limited to eight indexes', () => {
  assert.equal((sql.match(/CREATE INDEX IF NOT EXISTS/g) ?? []).length, 8);
  assert.doesNotMatch(sql, /DROP INDEX|DROP TABLE|ALTER TABLE|DELETE FROM|TRUNCATE/i);
});
