import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  "supabase/migrations/20261110005000_revoke_anonymous_shared_state_select.sql",
  "utf8",
);
const sql = migration.replace(/--.*$/gm, "");

test("removes anonymous SELECT from raw shared state", () => {
  assert.match(
    sql,
    /REVOKE\s+SELECT\s+ON\s+TABLE\s+public\.app_shared_state\s+FROM\s+PUBLIC\s*,\s*anon/i,
  );
});

test("removes direct gallery reads from public and authenticated clients", () => {
  assert.match(
    sql,
    /REVOKE\s+SELECT\s+ON\s+TABLE\s+public\.gallery_photos\s+FROM\s+PUBLIC\s*,\s*anon\s*,\s*authenticated/i,
  );
  assert.match(
    sql,
    /GRANT\s+SELECT\s+ON\s+TABLE\s+public\.gallery_photos\s+TO\s+service_role/i,
  );
});

test("does not alter shared-state authenticated access or RLS policies", () => {
  assert.doesNotMatch(
    sql,
    /REVOKE\s+SELECT\s+ON\s+TABLE\s+public\.app_shared_state[^;]*authenticated/i,
  );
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

test("hotfix workflow isolates the two migrations and verifies effective ACLs", () => {
  assert.match(workflow, /20261025021850/);
  assert.match(workflow, /--workdir \/tmp\/argenpadel-security-hotfix/);
  assert.match(workflow, /cp supabase\/migrations\/20261110005000_revoke_anonymous_shared_state_select\.sql/);
  assert.match(workflow, /cp supabase\/migrations\/20261110006000_restrict_public_sensitive_table_reads\.sql/);
  assert.match(workflow, /--dry-run/);
  assert.match(workflow, /actual.*20261110005000/s);
  assert.match(workflow, /20261110006000/);
  assert.match(workflow, /latest.*20261110006000/s);
  assert.match(workflow, /has_table_privilege\('anon','public\.app_shared_state','SELECT'\)/);
  assert.match(workflow, /has_table_privilege\('anon','public\.gallery_photos','SELECT'\)/);
  assert.match(workflow, /has_table_privilege\('authenticated','public\.gallery_photos','SELECT'\)/);
  assert.match(workflow, /has_table_privilege\('service_role','public\.gallery_photos','SELECT'\)/);
  assert.match(workflow, /has_table_privilege\('anon','public\.organizations','SELECT'\)/);
  assert.match(workflow, /has_table_privilege\('anon','public\.profiles','SELECT'\)/);
  assert.match(workflow, /has_table_privilege\('anon','public\.sponsors','SELECT'\)/);
  assert.match(workflow, /has_table_privilege\('anon','public\.tournaments','SELECT'\)/);
});

const sensitiveMigration = await readFile(
  "supabase/migrations/20261110006000_restrict_public_sensitive_table_reads.sql",
  "utf8",
);
const sensitiveSql = sensitiveMigration.replace(/--.*$/gm, "");

test("restringe tablas con datos personales y expone sólo modelos públicos", () => {
  assert.match(sensitiveSql, /REVOKE\s+SELECT\s+ON\s+TABLE\s+public\.organizations\s*,\s*public\.profiles\s*,\s*public\.sponsors\s+FROM\s+PUBLIC\s*,\s*anon\s*,\s*authenticated/i);
  assert.match(sensitiveSql, /GRANT\s+SELECT\s+ON\s+TABLE\s+public\.organizations\s*,\s*public\.profiles\s*,\s*public\.sponsors\s+TO\s+service_role/i);
  assert.match(sensitiveSql, /REVOKE\s+SELECT\s+ON\s+TABLE\s+public\.tournaments\s+FROM\s+PUBLIC\s*,\s*anon/i);
});
