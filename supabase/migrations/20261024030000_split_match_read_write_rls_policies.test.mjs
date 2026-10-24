import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('./20261024030000_split_match_read_write_rls_policies.sql', import.meta.url), 'utf8');

const tables = [
  ['matches', 'matches', 'private.can_manage_org(private.match_org_id(id))'],
  ['match_live_points', 'live_points', 'private.can_manage_org(private.match_org_id(match_id))'],
  ['match_participants', 'match_participants', 'private.can_manage_org(private.match_org_id(match_id))'],
  ['match_players', 'match_players', 'private.can_manage_org(private.match_org_id(match_id))'],
  ['match_sets', 'match_sets', 'private.can_manage_org(private.match_org_id(match_id))'],
];

test('splits five match management policies into INSERT, UPDATE and DELETE', () => {
  for (const [table, prefix, predicate] of tables) {
    assert.match(sql, new RegExp('DROP POLICY IF EXISTS ' + prefix + '_manage ON public\\.' + table, 'i'));
    assert.match(sql, new RegExp('CREATE POLICY ' + prefix + '_insert_manage ON public\\.' + table + '[\\s\\S]*?FOR INSERT TO public[\\s\\S]*?WITH CHECK \\(' + predicate.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&') + '\\)', 'i'));
    assert.match(sql, new RegExp('CREATE POLICY ' + prefix + '_update_manage ON public\\.' + table + '[\\s\\S]*?FOR UPDATE TO public[\\s\\S]*?USING \\(' + predicate.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&') + '\\)[\\s\\S]*?WITH CHECK \\(' + predicate.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&') + '\\)', 'i'));
    assert.match(sql, new RegExp('CREATE POLICY ' + prefix + '_delete_manage ON public\\.' + table + '[\\s\\S]*?FOR DELETE TO public[\\s\\S]*?USING \\(' + predicate.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&') + '\\)', 'i'));
  }
});

test('does not alter data or grants', () => {
  assert.doesNotMatch(sql, /\\b(GRANT|REVOKE|TRUNCATE|DELETE FROM|UPDATE\\s+public\\.|INSERT INTO)\\b/i);
  assert.doesNotMatch(sql, /FOR ALL/i);
});
