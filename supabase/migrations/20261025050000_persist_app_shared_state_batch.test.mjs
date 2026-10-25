import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261025050000_persist_app_shared_state_batch.sql", import.meta.url),
  "utf8",
);

test("shared-state batch persistence is transactional and never bypasses RLS", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.persist_app_shared_state_batch\(p_entries jsonb\)/i);
  assert.match(sql, /SECURITY INVOKER/i);
  assert.match(sql, /SET search_path = public, pg_temp/i);
  assert.match(sql, /SET row_security = on/i);
  assert.match(sql, /jsonb_array_elements\(p_entries\)/i);
  assert.match(sql, /must belong to exactly one tournament/i);
  assert.match(sql, /tournamentId does not match its key/i);
  assert.match(sql, /ON CONFLICT \(state_key\) DO UPDATE/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.persist_app_shared_state_batch\(jsonb\) FROM PUBLIC, anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.persist_app_shared_state_batch\(jsonb\) TO authenticated/i);
  assert.doesNotMatch(sql, /SECURITY DEFINER|CASCADE|DROP TABLE|TRUNCATE/i);
});
