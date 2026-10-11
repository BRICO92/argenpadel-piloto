import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261011031000_fix_reschedule_read_policy_scope.sql",
);
const migration = fs.readFileSync(migrationPath, "utf8");

test("reschedule read policy correlates the player to the same match", () => {
  assert.ok(migration.includes("DROP POLICY IF EXISTS reschedules_player_read ON public.match_reschedules"));
  assert.ok(migration.includes("CREATE POLICY reschedules_player_read"));
  assert.ok(migration.includes("mp.match_id = match_reschedules.match_id"));
  assert.ok(migration.includes("mp.player_id = (SELECT auth.uid())"));
  assert.ok(!migration.includes("mp.match_id = mp.match_id"));
});

test("reschedule read policy retains requester and organization-manager access", () => {
  assert.ok(migration.includes("requested_by = (SELECT auth.uid())"));
  assert.ok(migration.includes("public.can_manage_org(public.match_org_id(match_reschedules.match_id))"));
});
