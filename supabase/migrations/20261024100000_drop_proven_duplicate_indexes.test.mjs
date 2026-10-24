import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('./20261024100000_drop_proven_duplicate_indexes.sql', import.meta.url), 'utf8');

test('drops only the two non-unique indexes duplicated by unique indexes', () => {
  assert.match(sql, /DROP INDEX IF EXISTS public\.idx_elo_user_modality;/);
  assert.match(sql, /DROP INDEX IF EXISTS public\.idx_tournament_seeds_tournament;/);
  assert.equal((sql.match(/DROP INDEX/g) ?? []).length, 2);
  assert.doesNotMatch(sql, /DROP INDEX[^;]*(elo_ratings_user_id_modality_id_key|tournament_seeds_tournament_id_seed_number_key)/i);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM|GRANT|REVOKE/i);
});