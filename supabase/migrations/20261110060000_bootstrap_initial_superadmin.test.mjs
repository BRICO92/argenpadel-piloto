import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261110060000_bootstrap_initial_superadmin.sql", import.meta.url),
  "utf8",
);

test("first superadmin bootstrap is bound to the confirmed, exact Auth identity", () => {
  assert.match(sql, /SECURITY DEFINER/i);
  assert.match(sql, /auth\.uid\(\)/i);
  assert.match(sql, /auth\.users[\s\S]*email_confirmed_at IS NOT NULL/i);
  assert.match(sql, /briancoceresf@gmail\.com/i);
  assert.doesNotMatch(sql, /UPDATE\s+auth\.users|INSERT\s+INTO\s+auth\.users|app_metadata/i);
});

test("bootstrap is one-time and safe under concurrent requests", () => {
  assert.match(sql, /pg_advisory_xact_lock/i);
  assert.match(sql, /EXISTS \(SELECT 1 FROM public\.organization_members\)/i);
  assert.match(sql, /EXISTS \(SELECT 1 FROM public\.organizations\)/i);
  assert.match(sql, /SELECT count\(\*\) FROM auth\.users\) <> 1/i);
  assert.match(sql, /INSERT INTO public\.organizations[\s\S]*INSERT INTO public\.organization_members/i);
  assert.match(sql, /'superadmin'::public\.app_role/i);
});

test("bootstrap RPC is callable only by authenticated users", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION[\s\S]*FROM PUBLIC, anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION[\s\S]*TO authenticated/i);
  assert.match(sql, /SET search_path = public, auth, pg_temp/i);
});
