import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../scripts/audit-indexes.sql", import.meta.url), "utf8");
const normalized = sql.toLowerCase();

test("index inventory is explicitly read-only", () => {
  assert.match(normalized, /begin transaction read only/);
  assert.match(normalized, /rollback\s*;/);
  assert.doesNotMatch(normalized, /\b(create|alter|drop|truncate|insert|update|delete)\s+(index|table|schema|policy|function|trigger|into|from)\b/);
});

test("index inventory reports definitions, health, size and usage context", () => {
  for (const field of [
    "pg_get_indexdef", "pg_get_expr(i.indpred", "pg_get_expr(i.indexprs",
    "indisvalid", "indisready", "indislive", "pg_relation_size",
    "idx_scan", "stats_reset", "last_analyze", "last_autoanalyze",
    "backed_constraint_types"
  ]) assert.ok(normalized.includes(field), "missing audit field: " + field);
});

test("foreign-key coverage excludes partial, expression, non-btree and non-key-column matches", () => {
  assert.match(normalized, /contype = 'f'/);
  assert.match(normalized, /indisvalid and i\.indisready and i\.indislive/);
  assert.match(normalized, /am\.amname = 'btree'/);
  assert.match(normalized, /i\.indpred is null/);
  assert.match(normalized, /i\.indexprs is null/);
  assert.match(normalized, /i\.indnkeyatts >= cardinality\(/);
  assert.match(normalized, /cardinality\(f\.conkey\)/);
  assert.match(normalized, /foreign_keys_without_supporting_index/);
  assert.equal((normalized.match(/i\.indpred is null/g) || []).length, 3);
});
