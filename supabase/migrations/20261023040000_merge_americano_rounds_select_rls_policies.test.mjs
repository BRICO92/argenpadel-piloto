import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261023040000_merge_americano_rounds_select_rls_policies.sql", import.meta.url),
  "utf8",
);
const sql = migration.replace(/--.*$/gm, "");

test("replaces only the overlapping americano_rounds policies", () => {
  assert.match(sql, /DROP POLICY IF EXISTS americano_rounds_manage ON public\\.americano_rounds/i);
  assert.match(sql, /DROP POLICY IF EXISTS americano_rounds_public_read ON public\\.americano_rounds/i);
  assert.equal((sql.match(/DROP POLICY IF EXISTS/gi) ?? []).length, 2);
  assert.equal((sql.match(/CREATE POLICY/gi) ?? []).length, 4);
  assert.match(sql, /CREATE POLICY americano_rounds_manage_insert[\\s\\S]*?FOR INSERT TO public/i);
  assert.match(sql, /CREATE POLICY americano_rounds_manage_update[\\s\\S]*?FOR UPDATE TO public/i);
  assert.match(sql, /CREATE POLICY americano_rounds_manage_delete[\\s\\S]*?FOR DELETE TO public/i);
  assert.match(sql, /CREATE POLICY americano_rounds_public_read[\\s\\S]*?FOR SELECT TO public[\\s\\S]*?USING \\(true\\)/i);
});

test("preserves organization-scoped write authorization via the tournament relationship", () => {
  const relationship = /private\\.can_manage_org\\(\\([\\s\\S]*?FROM public\\.americano_configs ac[\\s\\S]*?JOIN public\\.tournament_categories tc ON tc\\.id = ac\\.tournament_category_id[\\s\\S]*?JOIN public\\.tournaments t ON t\\.id = tc\\.tournament_id[\\s\\S]*?WHERE ac\\.id = americano_rounds\\.americano_config_id[\\s\\S]*?\\)\\)/i;
  const insert = /CREATE POLICY americano_rounds_manage_insert[\\s\\S]*?WITH CHECK \\(([\\s\\S]*?)\\n\\);/i.exec(sql)?.[1] ?? "";
  const update = /CREATE POLICY americano_rounds_manage_update[\\s\\S]*?WITH CHECK \\(([\\s\\S]*?)\\n\\);/i.exec(sql)?.[0] ?? "";
  const deletePolicy = /CREATE POLICY americano_rounds_manage_delete[\\s\\S]*?USING \\(([\\s\\S]*?)\\n\\);/i.exec(sql)?.[0] ?? "";

  assert.match(insert, relationship, "INSERT must resolve organization through the tournament");
  assert.match(update, relationship, "UPDATE must resolve organization through the tournament");
  assert.match(deletePolicy, relationship, "DELETE must resolve organization through the tournament");
});

test("retains public SELECT behavior and does not alter grants, schema, or data", () => {
  assert.match(sql, /CREATE POLICY americano_rounds_public_read[\\s\\S]*?USING \\(true\\)/i);
  assert.doesNotMatch(sql, /\\b(GRANT|REVOKE|ALTER\\s+TABLE|TRUNCATE|DELETE\\s+FROM|UPDATE\\s+public\\.americano_rounds)\\b/i);
  assert.match(sql, /^\\s*BEGIN;/i);
  assert.match(sql, /COMMIT;\\s*$/i);
});
