import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('./20261024080000_split_tournament_read_write_rls_policies.sql', import.meta.url), 'utf8');

const oldPolicies = [
  ['org_members_manage', 'organization_members'],
  ['player_modalities_manage_self', 'player_modalities'],
  ['team_members_manage', 'team_members'],
  ['teams_manage', 'teams'],
  ['tournament_categories_manage', 'tournament_categories'],
  ['rounds_manage', 'tournament_rounds'],
  ['series_manage', 'tournament_series'],
  ['sessions_manage', 'tournament_sessions'],
  ['tournaments_manage', 'tournaments'],
];

test('splits nine tournament-related management policies into INSERT, UPDATE and DELETE', () => {
  for (const [oldName, table] of oldPolicies) {
    assert.ok(sql.includes('DROP POLICY IF EXISTS ' + oldName + ' ON public.' + table), oldName + ' removed');
    const prefix = oldName.replace(/_manage_self$|_manage$/, '').replace(/_manage$/, '');
    assert.ok(sql.includes('FOR INSERT TO public'), 'insert policies exist');
    assert.ok(sql.includes('FOR UPDATE TO public'), 'update policies exist');
    assert.ok(sql.includes('FOR DELETE TO public'), 'delete policies exist');
  }
  assert.equal((sql.match(/CREATE POLICY /g) || []).length, 27, 'exactly 27 write policies created');
});

test('retains separate read policies and does not alter grants or data', () => {
  for (const name of ['org_members_read', 'player_modalities_public_read', 'team_members_public_read',
    'teams_public_read', 'tournament_categories_public_read', 'rounds_public_read',
    'series_public_read', 'sessions_public_read', 'tournament_public_read']) {
    assert.doesNotMatch(sql, new RegExp('DROP POLICY IF EXISTS ' + name));
  }
  assert.doesNotMatch(sql, /\b(GRANT|REVOKE|TRUNCATE|DELETE FROM|UPDATE\s+public\.|INSERT INTO)\b/i);
  assert.doesNotMatch(sql, /FOR ALL/i);
});
