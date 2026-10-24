import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('./20261024030000_split_match_read_write_rls_policies.sql', import.meta.url), 'utf8');

const expected = [
  ['matches', 'matches', 'private.can_manage_org(private.match_org_id(id))'],
  ['match_live_points', 'live_points', 'private.can_manage_org(private.match_org_id(match_id))'],
  ['match_participants', 'match_participants', 'private.can_manage_org(private.match_org_id(match_id))'],
  ['match_players', 'match_players', 'private.can_manage_org(private.match_org_id(match_id))'],
  ['match_sets', 'match_sets', 'private.can_manage_org(private.match_org_id(match_id))'],
];

test('splits five management policies into INSERT, UPDATE and DELETE', () => {
  for (const [table, prefix, predicate] of expected) {
    assert.ok(sql.includes('DROP POLICY IF EXISTS ' + prefix + '_manage ON public.' + table));
    assert.ok(sql.includes('CREATE POLICY ' + prefix + '_insert_manage ON public.' + table));
    assert.ok(sql.includes('CREATE POLICY ' + prefix + '_update_manage ON public.' + table));
    assert.ok(sql.includes('CREATE POLICY ' + prefix + '_delete_manage ON public.' + table));
    assert.ok(sql.includes('FOR INSERT TO public\n  WITH CHECK (' + predicate + ')'));
    assert.ok(sql.includes('FOR UPDATE TO public\n  USING (' + predicate + ')\n  WITH CHECK (' + predicate + ')'));
    assert.ok(sql.includes('FOR DELETE TO public\n  USING (' + predicate + ')'));
  }
});

test('preserves separate public read policies and avoids grants or data changes', () => {
  for (const name of ['matches_public_read', 'live_points_public_read', 'match_participants_public_read', 'match_players_public_read', 'match_sets_public_read']) {
    assert.doesNotMatch(sql, new RegExp('DROP POLICY IF EXISTS ' + name));
  }
  assert.doesNotMatch(sql, /\b(GRANT|REVOKE|TRUNCATE|DELETE FROM|UPDATE\s+public\.|INSERT INTO)\b/i);
  assert.doesNotMatch(sql, /FOR ALL/i);
});
