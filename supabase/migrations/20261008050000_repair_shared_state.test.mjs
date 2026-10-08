import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("shared state drift repair recreates the table and preserves admin protection", async () => {
  const source = await readFile("supabase/migrations/20261008050000_repair_shared_state.sql", "utf8");
  assert.match(source, /create table if not exists public\.app_shared_state/);
  assert.match(source, /alter table public\.app_shared_state enable row level security/);
  assert.match(source, /state_key not in \('court_slots', 'recurring_bookings'\)/);
  assert.match(source, /app_metadata.*role.*admin/);
  assert.match(source, /create policy app_shared_state_admin_insert/);
  assert.match(source, /create policy app_shared_state_admin_update/);
});
