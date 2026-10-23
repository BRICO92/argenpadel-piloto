import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261023050000_merge_courts_select_rls_policies.sql", import.meta.url),
  "utf8",
);
const sql = migration.replace(/--.*$/gm, "");

function policy(name) {
  const start = sql.indexOf("CREATE POLICY " + name);
  assert.notEqual(start, -1, "missing policy: " + name);
  const next = sql.indexOf("CREATE POLICY ", start + 1);
  return sql.slice(start, next === -1 ? sql.length : next);
}

test("splits the courts ALL policy into command-specific policies", () => {
  assert.ok(sql.includes("DROP POLICY IF EXISTS courts_manage ON public.courts"));
  assert.ok(sql.includes("DROP POLICY IF EXISTS courts_public_read ON public.courts"));
  assert.equal((sql.match(/DROP POLICY IF EXISTS/g) ?? []).length, 2);
  assert.equal((sql.match(/CREATE POLICY/g) ?? []).length, 4);
  assert.ok(policy("courts_manage_insert").includes("FOR INSERT"));
  assert.ok(policy("courts_manage_update").includes("FOR UPDATE"));
  assert.ok(policy("courts_manage_delete").includes("FOR DELETE"));
  assert.ok(policy("courts_read_active_or_manage").includes("FOR SELECT"));
});

test("preserves organization authorization on every write and manager access to inactive courts", () => {
  const organizationCheck = "private.can_manage_org(organization_id)";
  for (const name of ["courts_manage_insert", "courts_manage_update", "courts_manage_delete"]) {
    assert.ok(policy(name).includes(organizationCheck), name + " must retain organization authorization");
  }
  assert.ok(policy("courts_manage_update").includes("USING"));
  assert.ok(policy("courts_manage_update").includes("WITH CHECK"));
  assert.ok(policy("courts_read_active_or_manage").includes("is_active = true OR private.can_manage_org(organization_id)"));
});

test("changes only RLS policies, without grants or table data/schema operations", () => {
  assert.doesNotMatch(sql, /GRANT|REVOKE|ALTER TABLE|TRUNCATE|DELETE FROM|UPDATE public\.courts/i);
  assert.ok(sql.trimStart().startsWith("BEGIN;"));
  assert.ok(sql.trimEnd().endsWith("COMMIT;"));
});
