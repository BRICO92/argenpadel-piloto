import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('./20261024020000_split_comment_votes_manage_policy.sql', import.meta.url), 'utf8');

test('splits comment vote management into write-only policies', () => {
  assert.match(sql, /DROP POLICY IF EXISTS comment_votes_manage_self ON public\.comment_votes/i);
  assert.match(sql, /CREATE POLICY comment_votes_insert_self[\s\S]*?FOR INSERT[\s\S]*?WITH CHECK \(user_id = \(SELECT auth\.uid\(\)\)\)/i);
  assert.match(sql, /CREATE POLICY comment_votes_update_self[\s\S]*?FOR UPDATE[\s\S]*?USING \(user_id = \(SELECT auth\.uid\(\)\)\)[\s\S]*?WITH CHECK \(user_id = \(SELECT auth\.uid\(\)\)\)/i);
  assert.match(sql, /CREATE POLICY comment_votes_delete_self[\s\S]*?FOR DELETE[\s\S]*?USING \(user_id = \(SELECT auth\.uid\(\)\)\)/i);
});

test('does not broaden grants or alter data', () => {
  assert.doesNotMatch(sql, /\b(GRANT|REVOKE|TRUNCATE|DELETE FROM|UPDATE\s+public\.|INSERT INTO)\b/i);
  assert.doesNotMatch(sql, /FOR ALL/i);
});
