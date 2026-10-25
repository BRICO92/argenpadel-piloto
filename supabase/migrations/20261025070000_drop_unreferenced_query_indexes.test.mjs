import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("drops only seven query indexes proven unused and not needed for foreign keys", async () => {
  const sql = await readFile("supabase/migrations/20261025070000_drop_unreferenced_query_indexes.sql", "utf8");
  const statements = sql.replace(/^\s*--.*$/gm, "");
  const expected = [
    "idx_banners_active",
    "cash_closings_date_idx",
    "financial_transactions_payment_method_idx",
    "financial_transactions_source_type_idx",
    "idx_matches_status_time",
    "idx_points_expiry",
    "idx_tournaments_dates",
  ];
  for (const name of expected) assert.match(statements, new RegExp("DROP INDEX IF EXISTS public\\." + name + "\\s*;", "i"));
  assert.equal((statements.match(/DROP INDEX IF EXISTS/gi) ?? []).length, 7);
  assert.doesNotMatch(statements, /CASCADE|DROP TABLE|DROP SCHEMA|financial_transactions_transaction_date_idx/i);
});
