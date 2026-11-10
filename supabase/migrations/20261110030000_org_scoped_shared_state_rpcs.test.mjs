import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("./20261110030000_org_scoped_shared_state_rpcs.sql", import.meta.url), "utf8");

test("shared-state RPCs require database-verified organization management", () => {
  assert.match(sql, /p_organization_id uuid[\s\S]*private\.can_manage_org\(p_organization_id\)/i);
  assert.match(sql, /SECURITY INVOKER/i);
  assert.match(sql, /SET row_security = on/i);
  assert.match(sql, /SET search_path = public, pg_temp/i);
  assert.doesNotMatch(sql, /auth\.jwt\(\).*role|app_metadata/i);
});

test("shared-state writes use the organization composite key", () => {
  assert.match(sql, /INSERT INTO public\.app_shared_state \(organization_id, state_key, data, updated_at\)/i);
  assert.match(sql, /ON CONFLICT \(organization_id, state_key\) DO UPDATE/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.persist_app_shared_state_batch\(uuid, jsonb\) FROM PUBLIC, anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.persist_app_shared_state_batch\(uuid, jsonb\) TO authenticated/i);
});

test("tournament creation inserts the canonical tournament row in the same transaction", () => {
  assert.match(sql, /INSERT INTO public\.tournaments[\s\S]*organization_id[\s\S]*ON CONFLICT \(id\) DO UPDATE/i);
  assert.match(sql, /public\.tournaments\.organization_id = p_organization_id/i);
  assert.match(sql, /p_tournament_id text[\s\S]*valid UUID tournament ID/i);
});

test("legacy global RPC signatures are removed", () => {
  assert.match(sql, /DROP FUNCTION IF EXISTS public\.persist_app_shared_state_batch\(jsonb\)/i);
  assert.match(sql, /DROP FUNCTION IF EXISTS public\.create_tournament_transaction\(text, jsonb\)/i);
});
