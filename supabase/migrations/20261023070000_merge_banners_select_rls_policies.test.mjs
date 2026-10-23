import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261023070000_merge_banners_select_rls_policies.sql", import.meta.url),
  "utf8",
);
const sql = migration.replace(/--.*$/gm, "");

function policy(name) {
  const start = sql.indexOf("CREATE POLICY " + name);
  assert.notEqual(start, -1, "missing policy: " + name);
  const next = sql.indexOf("CREATE POLICY ", start + 1);
  return sql.slice(start, next === -1 ? sql.length : next);
}

test("splits banners ALL policy into command-specific policies", () => {
  assert.ok(sql.includes("DROP POLICY IF EXISTS banners_manage ON public.banners"));
  assert.ok(sql.includes("DROP POLICY IF EXISTS banners_public_read ON public.banners"));
  assert.equal((sql.match(/DROP POLICY IF EXISTS/g) ?? []).length, 2);
  assert.equal((sql.match(/CREATE POLICY/g) ?? []).length, 4);
  assert.ok(policy("banners_manage_insert").includes("FOR INSERT"));
  assert.ok(policy("banners_manage_update").includes("FOR UPDATE"));
  assert.ok(policy("banners_manage_delete").includes("FOR DELETE"));
  assert.ok(policy("banners_read_active_or_manage").includes("FOR SELECT"));
});

test("preserves public visibility windows and manager access", () => {
  const organizationCheck = "private.can_manage_org(organization_id)";
  for (const name of ["banners_manage_insert", "banners_manage_update", "banners_manage_delete"]) {
    assert.ok(policy(name).includes(organizationCheck), name + " must retain organization authorization");
  }
  assert.ok(policy("banners_manage_update").includes("USING"));
  assert.ok(policy("banners_manage_update").includes("WITH CHECK"));
  const read = policy("banners_read_active_or_manage");
  assert.ok(read.includes("status = 'ACTIVE'::ad_status"));
  assert.ok(read.includes("starts_at IS NULL OR starts_at <= now()"));
  assert.ok(read.includes("ends_at IS NULL OR ends_at >= now()"));
  assert.ok(read.includes(organizationCheck));
});

test("changes only RLS policies, without grants or table data/schema operations", () => {
  assert.doesNotMatch(sql, /GRANT|REVOKE|ALTER TABLE|TRUNCATE|DELETE FROM|UPDATE public\.banners/i);
  assert.ok(sql.trimStart().startsWith("BEGIN;"));
  assert.ok(sql.trimEnd().endsWith("COMMIT;"));
});
