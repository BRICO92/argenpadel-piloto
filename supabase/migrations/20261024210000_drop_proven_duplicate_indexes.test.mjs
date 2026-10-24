import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('./20261024210000_drop_proven_duplicate_indexes.sql', import.meta.url), 'utf8');

test('drops only unused non-unique indexes covered by unique indexes', () => {
  const candidates = [
    'idx_elo_user_modality',
    'idx_tournament_seeds_tournament',
    'idx_org_members_org',
    'idx_tc_tournament',
    'idx_opponent_history_tournament',
    'idx_pair_history_tournament',
    'idx_series_org',
  ];
  for (const indexName of candidates) {
    assert.match(sql, new RegExp('DROP INDEX IF EXISTS public\\.' + indexName + ';'));
  }
  assert.equal((sql.match(/DROP INDEX/g) ?? []).length, candidates.length);
  assert.doesNotMatch(sql, /DROP INDEX[^;]*(elo_ratings_user_id_modality_id_key|tournament_seeds_tournament_id_seed_number_key|organization_members_organization_id_user_id_key|tournament_categories_tournament_id_modality_id_category_id_key|tournament_opponent_history_tournament_id_player_a_id_playe_key|tournament_pair_history_tournament_id_player_a_id_player_b__key|tournament_series_organization_id_slug_key)/i);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM|GRANT|REVOKE/i);
});