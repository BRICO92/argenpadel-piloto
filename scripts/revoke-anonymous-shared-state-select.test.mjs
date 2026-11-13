import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  "supabase/migrations/20261110005000_revoke_anonymous_shared_state_select.sql",
  "utf8",
);
const sql = migration.replace(/--.*$/gm, "");

test("revokes raw shared-state SELECT from anon and PUBLIC", () => {
  assert.match(
    migration,
    /REVOKE\s+SELECT\s+ON\s+TABLE\s+public\.app_shared_state\s+FROM\s+PUBLIC\s*,\s*anon/i,
  );
});

test("does not revoke authenticated reads or modify RLS policies", () => {
  assert.doesNotMatch(migration, /FROM\s+[^;]*authenticated/i);
  assert.doesNotMatch(migration, /DROP\s+POLICY|ALTER\s+POLICY|CREATE\s+POLICY/i);
});
