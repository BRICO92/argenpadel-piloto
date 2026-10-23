import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261023040000_merge_americano_rounds_select_rls_policies.sql", import.meta.url),
  "utf8",
);
const sql = migration.replace(/--.*$/gm, "");

function policy(name) {
  const start = sql.indexOf("CREATE POLICY " + name);
  assert.notEqual(start, -1, "missing policy: " + name);
  const next = sql.indexOf("CREATE POLICY ", start + 1);
  return sql.slice(start, next === -1 ? sql.length : next);
}

test("replaces only the overlapping americano_rounds policies", () => {
  assert.ok(sql.includes("DROP POLICY IF EXISTS americano_rounds_manage ON public.americano_rounds"));
  assert.ok(sql.includes("DROP POLICY IF EXISTS americano_rounds_public_read ON public.americano_rounds"));
  assert.equal((sql.match(/DROP POLICY IF EXISTS/g) ?? []).length, 2);
  assert.equal((sql.match(/CREATE POLICY/g) ?? []).length, 4);
  assert.ok(policy("americano_rounds_manage_insert").includes("FOR INSERT"));
  assert.ok(policy("americano_rounds_manage_update").includes("FOR UPDATE"));
  assert.ok(policy("americano_rounds_manage_delete").includes("FOR DELETE"));
  assert.ok(policy("americano_rounds_public_read").includes("FOR SELECT"));
});

test("preserves organization-scoped write authorization through the tournament relationship", () => {
  const expectedAuthorization = [
    "private.can_manage_org((",
    "FROM public.americano_configs ac",
    "JOIN public.tournament_categories tc ON tc.id = ac.tournament_category_id",
    "JOIN public.tournaments t ON t.id = tc.tournament_id",
    "WHERE ac.id = americano_rounds.americano_config_id",
  ];

  for (const name of [
    "americano_rounds_manage_insert",
    "americano_rounds_manage_update",
    "americano_rounds_manage_delete",
  ]) {
    const definition = policy(name);
    for (const fragment of expectedAuthorization) {
      assert.ok(definition.includes(fragment), name + " missing authorization fragment: " + fragment);
    }
  }

  assert.ok(policy("americano_rounds_manage_insert").includes("WITH CHECK"));
  assert.ok(policy("americano_rounds_manage_update").includes("USING"));
  assert.ok(policy("americano_rounds_manage_update").includes("WITH CHECK"));
  assert.ok(policy("americano_rounds_manage_delete").includes("USING"));
});

test("retains public SELECT behavior and does not alter grants, schema, or data", () => {
  assert.ok(policy("americano_rounds_public_read").includes("USING (true)"));
  assert.doesNotMatch(sql, /GRANT|REVOKE|ALTER TABLE|TRUNCATE|DELETE FROM|UPDATE public\.americano_rounds/i);
  assert.ok(sql.trimStart().startsWith("BEGIN;"));
  assert.ok(sql.trimEnd().endsWith("COMMIT;"));
});
