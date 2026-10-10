import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sql = await readFile(new URL('./20261009020000_harden_function_search_paths.sql', import.meta.url), 'utf8');

const functions = [
  ['set_updated_at', ''],
  ['padeliq_expected_score', 'numeric, numeric'],
  ['padeliq_margin_multiplier', 'integer, integer'],
  ['padeliq_upset_multiplier', 'numeric, numeric'],
  ['padeliq_confidence_multiplier', 'integer'],
  ['touch_match_player_stats', ''],
  ['validate_match_participants', ''],
  ['normalized_player_pair', 'uuid, uuid'],
  ['padeliq_partner_repeat_penalty', 'uuid, uuid, uuid'],
  ['padeliq_opponent_repeat_penalty', 'uuid, uuid, uuid'],
  ['padeliq_pair_balance_penalty', 'numeric, numeric'],
  ['fixture_candidate_penalty', 'uuid, uuid, uuid, uuid, uuid'],
  ['fixture_quality_score', 'numeric, numeric, numeric, numeric, numeric'],
];

test('all flagged helper and trigger functions pin search_path', () => {
  for (const [name, signature] of functions) {
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedSignature = signature.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(
      sql,
      new RegExp('ALTER\\s+FUNCTION\\s+public\\.' + escapedName + '\\s*\\(\\s*' + escapedSignature + '\\s*\\)\\s+SET\\s+search_path\\s*=\\s*public\\s*,\\s*pg_temp', 'i'),
      name + ' should pin its search_path',
    );
  }
});
