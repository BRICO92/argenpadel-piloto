import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(join(here, '20261015010000_index_match_foreign_keys.sql'), 'utf8');

test('adds indexes for the selected unindexed match foreign keys', () => {
  for (const column of ['team_a_id', 'team_b_id', 'winner_team_id', 'finalized_by', 'rescheduled_from']) {
    assert.match(sql, new RegExp('CREATE INDEX IF NOT EXISTS idx_matches_' + column + ' ON public\\.matches \\(' + column + '\\)'));
  }
});

test('keeps the migration repeat-safe and scoped to matches indexes', () => {
  assert.equal((sql.match(/CREATE INDEX IF NOT EXISTS/g) ?? []).length, 5);
  assert.doesNotMatch(sql, /DROP INDEX|DROP TABLE|ALTER TABLE/i);
});
