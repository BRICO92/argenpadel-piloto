import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("tournament creation initializes all scoped and global state atomically under RLS", async () => {
  const sql = await readFile("supabase/migrations/20261025060000_create_tournament_transaction.sql", "utf8");
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.create_tournament_transaction\(\s*p_tournament_id text,\s*p_entries jsonb/i);
  assert.match(sql, /SECURITY INVOKER/i);
  assert.match(sql, /SET search_path = public, pg_temp/i);
  assert.match(sql, /SET row_security = on/i);
  assert.match(sql, /payload must be a JSON array/i);
  assert.match(sql, /requires exactly 10 state entries/i);
  assert.ok(sql.indexOf("IF jsonb_typeof(p_entries) IS DISTINCT FROM 'array' THEN") < sql.indexOf("IF jsonb_array_length(p_entries) <> 10 THEN"), "validate the JSON type before reading its length");
  assert.match(sql, /unexpected key or payload/i);
  assert.match(sql, /missing a required state entry or has duplicate keys/i);
  assert.match(sql, /Scoped tournament state does not match/i);
  assert.match(sql, /Active tournament does not match/i);
  assert.match(sql, /Tournament registry must include the new tournament/i);
  assert.match(sql, /ON CONFLICT \(state_key\) DO UPDATE/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.create_tournament_transaction\(text, jsonb\) FROM PUBLIC, anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.create_tournament_transaction\(text, jsonb\) TO authenticated/i);
  assert.doesNotMatch(sql, /SECURITY DEFINER|CASCADE|DELETE FROM|DROP TABLE|TRUNCATE/i);
});
