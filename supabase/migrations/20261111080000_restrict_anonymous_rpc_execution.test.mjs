import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(
  new URL("./20261111080000_restrict_anonymous_rpc_execution.sql", import.meta.url),
  "utf8",
);

test("revokes default EXECUTE on future public functions from PUBLIC and anon", () => {
  assert.match(sql, /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public[\s\S]*REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon/i);
});

test("revokes anonymous EXECUTE from data-reading and trigger helpers while preserving authenticated/service", () => {
  assert.match(sql, /REVOKE EXECUTE ON FUNCTION public\.fixture_candidate_penalty\(uuid, uuid, uuid, uuid, uuid\) FROM PUBLIC, anon/i);
  assert.match(sql, /REVOKE EXECUTE ON FUNCTION public\.padeliq_opponent_repeat_penalty\(uuid, uuid, uuid\) FROM PUBLIC, anon/i);
  assert.match(sql, /REVOKE EXECUTE ON FUNCTION public\.padeliq_partner_repeat_penalty\(uuid, uuid, uuid\) FROM PUBLIC, anon/i);
  assert.match(sql, /REVOKE EXECUTE ON FUNCTION public\.set_updated_at\(\) FROM PUBLIC, anon/i);
  assert.match(sql, /REVOKE EXECUTE ON FUNCTION public\.touch_match_player_stats\(\) FROM PUBLIC, anon/i);
  assert.match(sql, /REVOKE EXECUTE ON FUNCTION public\.validate_match_participants\(\) FROM PUBLIC, anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.fixture_candidate_penalty\(uuid, uuid, uuid, uuid, uuid\) TO authenticated, service_role/i);
});
