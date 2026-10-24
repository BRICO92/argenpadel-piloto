import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('./20261024080000_split_tournament_read_write_rls_policies.sql', import.meta.url), 'utf8');
const normalizedSql = sql.replace(/\s+/g, ' ');

const policies = [
  { old: 'org_members_manage', table: 'organization_members', prefix: 'org_members', predicate: 'private.can_manage_org(organization_id)' },
  { old: 'player_modalities_manage_self', table: 'player_modalities', prefix: 'player_modalities', predicate: 'user_id = (SELECT auth.uid())' },
  { old: 'team_members_manage', table: 'team_members', prefix: 'team_members', predicate: 'private.can_manage_org((SELECT private.tournament_category_org_id(teams.tournament_category_id) FROM teams WHERE teams.id = team_members.team_id))' },
  { old: 'teams_manage', table: 'teams', prefix: 'teams', predicate: 'private.can_manage_org(private.tournament_category_org_id(tournament_category_id))' },
  { old: 'tournament_categories_manage', table: 'tournament_categories', prefix: 'tournament_categories', predicate: 'private.can_manage_org(private.tournament_category_org_id(id))' },
  { old: 'rounds_manage', table: 'tournament_rounds', prefix: 'rounds', predicate: 'private.can_manage_org(private.tournament_category_org_id(tournament_category_id))' },
  { old: 'series_manage', table: 'tournament_series', prefix: 'series', predicate: 'private.can_manage_org(organization_id)' },
  { old: 'sessions_manage', table: 'tournament_sessions', prefix: 'sessions', predicate: 'private.can_manage_org((SELECT tournaments.organization_id FROM tournaments WHERE tournaments.id = tournament_sessions.tournament_id))' },
  { old: 'tournaments_manage', table: 'tournaments', prefix: 'tournaments', predicate: 'private.can_manage_org(organization_id)' },
];

test('splits nine management policies into INSERT, UPDATE and DELETE with unchanged predicates', () => {
  for (const { old, table, prefix, predicate } of policies) {
    assert.ok(sql.includes('DROP POLICY IF EXISTS ' + old + ' ON public.' + table), old + ' is removed');
    assert.ok(sql.includes('CREATE POLICY ' + prefix + '_insert' + (prefix === 'player_modalities' ? '_self' : '_manage') + ' ON public.' + table));
    assert.ok(sql.includes('CREATE POLICY ' + prefix + '_update' + (prefix === 'player_modalities' ? '_self' : '_manage') + ' ON public.' + table));
    assert.ok(sql.includes('CREATE POLICY ' + prefix + '_delete' + (prefix === 'player_modalities' ? '_self' : '_manage') + ' ON public.' + table));
    assert.ok(normalizedSql.includes('WITH CHECK (' + predicate + ')'), old + ' insert/update predicate preserved');
    assert.ok(normalizedSql.includes('USING (' + predicate + ')'), old + ' update/delete predicate preserved');
  }
  assert.equal((sql.match(/CREATE POLICY /g) || []).length, 27, 'exactly 27 write policies created');
});

test('retains independent read policies and does not alter grants or data', () => {
  for (const name of ['org_members_read', 'player_modalities_public_read', 'team_members_public_read',
    'teams_public_read', 'tournament_categories_public_read', 'rounds_public_read',
    'series_public_read', 'sessions_public_read', 'tournament_public_read']) {
    assert.doesNotMatch(sql, new RegExp('DROP POLICY IF EXISTS ' + name));
  }
  assert.doesNotMatch(sql, /\b(GRANT|REVOKE|TRUNCATE|DELETE FROM|UPDATE\s+public\.|INSERT INTO)\b/i);
  assert.doesNotMatch(sql, /FOR ALL/i);
});
