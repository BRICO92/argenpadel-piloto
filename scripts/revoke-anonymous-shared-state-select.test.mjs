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
    sql,
    /REVOKE\s+SELECT\s+ON\s+TABLE\s+public\.app_shared_state\s+FROM\s+PUBLIC\s*,\s*anon/i,
  );
});

test("does not revoke authenticated reads or modify RLS policies", () => {
  assert.doesNotMatch(sql, /FROM\s+[^;]*authenticated/i);
  assert.doesNotMatch(sql, /DROP\s+POLICY|ALTER\s+POLICY|CREATE\s+POLICY/i);
});

const workflow = await readFile(
  ".github/workflows/security-shared-state-hotfix.yml",
  "utf8",
);

test("hotfix workflow is manual, main-only, and confirmation-gated", () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /github\.ref\s*==\s*'refs\/heads\/main'/);
  assert.match(workflow, /inputs\.confirm_apply/);
});

test("hotfix workflow rejects unexpected migration batches before applying", () => {
  assert.match(workflow, /20261025021850/);
  assert.match(workflow, /--workdir \/tmp\/argenpadel-security-hotfix/);
  assert.match(workflow, /cp supabase\/migrations\/20261110005000_revoke_anonymous_shared_state_select\.sql/);
  assert.match(workflow, /--dry-run/);
  assert.match(workflow, /actual.*20261110005000/s);
  assert.match(workflow, /20261110005000/);
});
