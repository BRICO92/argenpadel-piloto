import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261023060000_merge_sponsors_select_rls_policies.sql", import.meta.url),
  "utf8",
);
const sql = migration.replace(/--.*$/gm, "");

function policy(name) {
  const start = sql.indexOf("CREATE POLICY " + name);
  assert.notEqual(start, -1, "missing policy: " + name);
  const next = sql.indexOf("CREATE POLICY ", start + 1);
  return sql.slice(start, next === -1 ? sql.length : next);
}

test("splits sponsors ALL policy into command-specific policies", () => {
  assert.ok(sql.includes("DROP POLICY IF EXISTS sponsors_manage ON public.sponsors"));
  assert.ok(sql.includes("DROP POLICY IF EXISTS sponsors_public_read ON public.sponsors"));
  assert.equal((sql.match(/DROP POLICY IF EXISTS/g) ?? []).length, 2);
  assert.equal((sql.match(/CREATE POLICY/g) ?? []).length, 4);
  assert.ok(policy("sponsors_manage_insert").includes("FOR INSERT"));
  assert.ok(policy("sponsors_manage_update").includes("FOR UPDATE"));
  assert.ok(policy("sponsors_manage_delete").includes("FOR DELETE"));
  assert.ok(policy("sponsors_read_active_or_manage").includes("FOR SELECT"));
});

test("preserves organization authorization on writes and manager access to inactive sponsors", () => {
  const organizationCheck = "private.can_manage_org(organization_id)";
  for (const name of ["sponsors_manage_insert", "sponsors_manage_update", "sponsors_manage_delete"]) {
    assert.ok(policy(name).includes(organizationCheck), name + " must retain organization authorization");
  }
  assert.ok(policy("sponsors_manage_update").includes("USING"));
  assert.ok(policy("sponsors_manage_update").includes("WITH CHECK"));
  assert.ok(policy("sponsors_read_active_or_manage").includes("status = 'active'::text OR private.can_manage_org(organization_id)"));
});

test("changes only RLS policies, without grants or table data/schema operations", () => {
  assert.doesNotMatch(sql, /GRANT|REVOKE|ALTER TABLE|TRUNCATE|DELETE FROM|UPDATE public\.sponsors/i);
  assert.ok(sql.trimStart().startsWith("BEGIN;"));
  assert.ok(sql.trimEnd().endsWith("COMMIT;"));
});
