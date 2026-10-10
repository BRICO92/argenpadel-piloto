import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sql = await readFile(new URL('./20261009020000_harden_function_search_path.sql', import.meta.url), 'utf8');

test('all advisor-flagged helper and trigger functions pin search_path', () => {
  const functions = [
    'set_updated_at',
    'padeliq_expected_score',
    'padeliq_margin_multiplier',
    'padeliq_upset_multiplier',
    'padeliq_confidence_multiplier',
    'touch_match_player_stats',
    'validate_match_participants',
    'normalized_player_pair',
    'padeliq_partner_repeat_penalty',
    'padeliq_opponent_repeat_penalty',
    'padeliq_pair_balance_penalty',
    'fixture_candidate_penalty',
    'fixture_quality_score',
  ];

  for (const name of functions) {
    assert.match(
      sql,
      new RegExp('ALTER\\s+FUNCTION\\s+public\\.' + name + '\\s*\\([^;]*\\)\\s+SET\\s+search_path\\s*=\\s*public\\s*,\\s*pg_temp', 'i'),
      \`missing fixed search_path for \${name}\`,
    );
  }
  assert.equal((sql.match(/ALTER\s+FUNCTION/gi) ?? []).length, functions.length);
});
