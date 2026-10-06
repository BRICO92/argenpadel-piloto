import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("financial tables deny anon and allow only authenticated users", async () => {
  const sql = await readFile("supabase/migrations/20261006020100_harden_financial_rls.sql", "utf8");
  for (const table of ["club_financial_config", "financial_transactions", "cash_closings"]) {
    assert.match(sql, new RegExp(`revoke all on table public\\.${table} from anon;`));
    assert.match(sql, new RegExp(`grant select, insert, update, delete on table public\\.${table} to authenticated;`));
  }
  assert.doesNotMatch(sql, /create policy [^;]+ for (select|all) using \(true\);/i);
  assert.match(sql, /create policy financial_transactions_read[\s\S]*for select to authenticated using \(true\)/);
  assert.match(sql, /create policy financial_transactions_write[\s\S]*for all to authenticated using \(true\) with check \(true\)/);
});
