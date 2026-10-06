import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("financial and admin shared-state RLS requires explicit admin role", async () => {
  const financial = await readFile("supabase/migrations/20261006020100_harden_financial_rls.sql", "utf8");
  const rbac = await readFile("supabase/migrations/20261006030000_admin_rbac.sql", "utf8");
  for (const table of ["club_financial_config", "financial_transactions", "cash_closings"]) {
    assert.match(rbac, new RegExp(`create policy .*\\n  on public\\.${table}`, "s"));
  }
  assert.match(rbac, /auth\.jwt\(\) -> 'app_metadata' ->> 'role'/);
  assert.doesNotMatch(financial, /using \(true\)/);
  assert.match(rbac, /state_key in \('court_slots', 'recurring_bookings'\)/);
  assert.match(rbac, /to authenticated/);
});
