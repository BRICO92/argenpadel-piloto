import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261024010000_remove_redundant_financial_read_policies.sql", import.meta.url),
  "utf8",
);

test("removes only the two redundant financial SELECT policies", () => {
  const drops = [...migration.matchAll(/DROP POLICY IF EXISTS ([a-z_]+) ON public\.([a-z_]+);/g)]
    .map((match) => [match[1], match[2]]);
  assert.deepEqual(drops, [
    ["club_financial_config_read", "club_financial_config"],
    ["financial_transactions_read", "financial_transactions"],
  ]);
});

test("migration does not modify grants, roles, schema, or data", () => {
  const forbiddenSql = /\bGRANT\b|\bREVOKE\b|\bALTER\s+TABLE\b|\bTRUNCATE\b|\bDELETE\b|\bUPDATE\b|\bINSERT\b/i;
  assert.equal(forbiddenSql.test(migration), false);
});

test("migration preserves the admin-only authorization contract", () => {
  assert.match(migration, /club_financial_config_read ON public\.club_financial_config/);
  assert.match(migration, /financial_transactions_read ON public\.financial_transactions/);
  assert.equal((migration.match(/DROP POLICY IF EXISTS/g) || []).length, 2);
});
