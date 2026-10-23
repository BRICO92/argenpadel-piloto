import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261023030000_merge_ad_spots_select_rls_policies.sql", import.meta.url),
  "utf8",
);
const sql = migration.replace(/--.*$/gm, "");

test("replaces only the overlapping ad_spots management and public-read policies", () => {
  assert.match(sql, /DROP POLICY IF EXISTS ad_spots_manage ON public\.ad_spots/i);
  assert.match(sql, /DROP POLICY IF EXISTS ad_spots_public_read ON public\.ad_spots/i);
  assert.equal((sql.match(/DROP POLICY IF EXISTS/gi) ?? []).length, 2);
  assert.equal((sql.match(/CREATE POLICY/gi) ?? []).length, 4);
  assert.match(sql, /CREATE POLICY ad_spots_manage_insert\s+ON public\.ad_spots[\s\S]*?FOR INSERT\s+TO public/i);
  assert.match(sql, /CREATE POLICY ad_spots_manage_update\s+ON public\.ad_spots[\s\S]*?FOR UPDATE\s+TO public/i);
  assert.match(sql, /CREATE POLICY ad_spots_manage_delete\s+ON public\.ad_spots[\s\S]*?FOR DELETE\s+TO public/i);
  assert.match(sql, /CREATE POLICY ad_spots_read_active_or_manage\s+ON public\.ad_spots[\s\S]*?FOR SELECT\s+TO public/i);
});

test("preserves organization-scoped writes and both SELECT access paths", () => {
  const manage = /private\.can_manage_org\(organization_id\)/i;
  const insert = /CREATE POLICY ad_spots_manage_insert[\s\S]*?WITH CHECK\s*\(private\.can_manage_org\(organization_id\)\)/i.exec(sql)?.[0] ?? "";
  const update = /CREATE POLICY ad_spots_manage_update[\s\S]*?WITH CHECK\s*\(private\.can_manage_org\(organization_id\)\)/i.exec(sql)?.[0] ?? "";
  const deletePolicy = /CREATE POLICY ad_spots_manage_delete[\s\S]*?USING\s*\(private\.can_manage_org\(organization_id\)\)/i.exec(sql)?.[0] ?? "";
  const select = /CREATE POLICY ad_spots_read_active_or_manage[\s\S]*?USING\s*\(([\s\S]*?)\)\s*;/i.exec(sql)?.[1] ?? "";

  assert.match(insert, manage, "INSERT must remain organization-scoped");
  assert.match(update, manage, "UPDATE must remain organization-scoped");
  assert.match(deletePolicy, manage, "DELETE must remain organization-scoped");
  assert.match(select, /is_active\s*=\s*true/i, "SELECT must preserve active public reads");
  assert.match(select, manage, "SELECT must preserve managers' access to inactive rows");
  assert.match(select, /\bOR\b/i, "SELECT must retain the old permissive OR behavior");
});

test("does not change grants, table structure, or data", () => {
  assert.doesNotMatch(sql, /\b(GRANT|REVOKE|ALTER\s+TABLE|TRUNCATE|DELETE\s+FROM|UPDATE\s+public\.ad_spots)\b/i);
  assert.match(sql, /^\s*BEGIN;/i);
  assert.match(sql, /COMMIT;\s*$/i);
});
