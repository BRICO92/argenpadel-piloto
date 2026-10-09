import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("match score RPCs require organization moderation and an authenticated caller", async () => {
  const sql = await readFile("supabase/migrations/20261008070000_harden_match_score_rpcs.sql", "utf8");
  const normalized = sql.toLowerCase();

  for (const fn of ["record_match_point", "undo_last_match_point", "lock_match_score"]) {
    assert.ok(normalized.includes("create or replace function public." + fn));
    assert.ok(normalized.includes("revoke execute on function public." + fn + "("));
    assert.ok(normalized.includes(" from public, anon;"));
    assert.ok(normalized.includes("grant execute on function public." + fn + "("));
    assert.ok(normalized.includes(" to authenticated;"));
  }

  assert.equal(sql.split("if auth.uid() is null then").length - 1, 3);
  assert.equal(sql.split("not public.can_moderate_org(v_org_id)").length - 1, 3);
  assert.ok(sql.includes("p_winning_side, auth.uid()"));
  assert.ok(sql.includes("finalized_by = auth.uid()"));
  assert.ok(sql.includes("El marcador está cerrado"));
  assert.match(sql, /for update/i);
});
