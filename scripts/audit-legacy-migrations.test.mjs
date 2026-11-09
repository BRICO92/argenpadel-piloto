import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

test("unapplied permissive shared-state migration is archived outside executable migrations", async () => {
  await assert.rejects(
    access("supabase/migrations/20260914_shared_state.sql"),
    { code: "ENOENT" },
    "the legacy migration must not be replayed by a future migration push",
  );

  const archived = await readFile(
    "supabase/legacy-migrations/20260914_shared_state.sql.archived",
    "utf8",
  );
  assert.match(archived, /HISTORICAL ARCHIVE ONLY — DO NOT EXECUTE/);
  assert.match(archived, /create policy app_shared_state_insert[\s\S]*with check \(true\)/i);
  assert.match(archived, /20261025010000_lock_down_app_shared_state_anonymous_writes/);
});
