import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sql = await readFile(new URL('./20261010060000_restrict_padeliq_result_rpc.sql', import.meta.url), 'utf8');

test('legacy PadelIQ SECURITY DEFINER RPC is restricted to trusted server-side role', () => {
  assert.match(sql, /ALTER\s+FUNCTION\s+public\.apply_padeliq_result\s*\([\s\S]*?\)\s+SET\s+search_path\s*=\s*public\s*,\s*pg_temp/i);
  assert.match(sql, /REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+FUNCTION\s+public\.apply_padeliq_result\s*\([\s\S]*?\)\s+FROM\s+PUBLIC\s*,\s*anon\s*,\s*authenticated/i);
  assert.match(sql, /GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.apply_padeliq_result\s*\([\s\S]*?\)\s+TO\s+service_role/i);
});
