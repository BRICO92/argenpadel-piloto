import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("match score RPCs require organization moderation and an authenticated caller", async () => {
  const sql = await readFile("supabase/migrations/20261008070000_harden_match_score_rpcs.sql", "utf8");

  for (const fn of ["record_match_point", "undo_last_match_point", "lock_match_score"]) {
    assert.match(sql, new RegExp(`create or replace function public\\.${fn}`, "i"));
    assert.match(sql, new RegExp(`revoke execute on function public\\.${fn}\\([\s\S]*? from public, anon`, "i"));
    assert.match(sql, new RegExp(`grant execute on function public\\.${fn}\\([\s\S]*? to authenticated, service_role`, "i"));
  }

  assert.equal((sql.match(/if auth\\.uid\\(\\) is null then/gi) || []).length, 3);
  assert.equal((sql.match(/not public\\.can_moderate_org\\(v_org_id\\)/gi) || []).length, 3);
  assert.match(sql, /created_by,\s*auth\\.uid\\(\\)/i);
  assert.match(sql, /finalized_by = auth\\.uid\\(\\)/i);
  assert.match(sql, /El marcador está cerrado/);
  assert.match(sql, /for update/i);
});
