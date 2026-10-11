import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261011032000_scope_player_request_inserts.sql",
);
const migration = fs.readFileSync(migrationPath, "utf8");

test("reschedule inserts require requester identity and same-match participation", () => {
  assert.ok(migration.includes("CREATE POLICY reschedules_insert_player"));
  assert.ok(migration.includes("requested_by = (SELECT auth.uid())"));
  assert.ok(migration.includes("mp.match_id = match_reschedules.match_id"));
  assert.ok(migration.includes("mp.player_id = (SELECT auth.uid())"));
});

test("replacement inserts require requester identity and same-match participation", () => {
  assert.ok(migration.includes("CREATE POLICY replacement_create_self"));
  assert.ok(migration.includes("mp.match_id = match_replacement_requests.match_id"));
  assert.ok(migration.includes("mp.player_id = (SELECT auth.uid())"));
});
