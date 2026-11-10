import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("shared state read failures are surfaced instead of converted to empty data", async () => {
  const source = await readFile("lib/shared-state.ts", "utf8");
  assert.match(source, /if\s*\(error\)\s*throw error/);
});

test("operation dashboard reads cloud-shaped records and never falls back to local schedules", async () => {
  const source = await readFile("app/admin/operacion-pro/page.tsx", "utf8");
  assert.match(source, /readSharedState<\{slots\?:Slot\[\]\}>\("court_slots"\)/);
  assert.match(source, /readSharedState<\{items\?:Recurring\[\]\}>\("recurring_bookings"\)/);
  assert.match(source, /readSharedState<\{matches\?:OpenMatch\[\]\}>\("open_matches"\)/);
  assert.doesNotMatch(source, /argenpadel-court-slots|argenpadel-recurring-bookings|argenpadel-open-matches/);
});

test("admin court agenda uses cloud as source of truth and persists cache only after cloud success", async () => {
  const source = await readFile("app/admin/canchas/page.tsx", "utf8");
  assert.doesNotMatch(source, /localStorage\.getItem\("argenpadel-court-slots"\)/);
  assert.doesNotMatch(source, /localStorage\.getItem\("argenpadel-recurring-bookings"\)/);
  const cloudWrite = source.indexOf('client.from("app_shared_state").upsert');
  const cacheWrite = source.indexOf('localStorage.setItem("argenpadel-court-slots"');
  assert.ok(cloudWrite >= 0 && cacheWrite > cloudWrite, "local cache must be updated only after a successful cloud upsert");
  assert.match(source, /if\(!await save\(next\)\)return/);
  assert.match(source, /existingError/);
});

test("administration dashboard does not substitute local financial or tournament data in cloud mode", async () => {
  const source = await readFile("app/administracion/page.tsx", "utf8");
  assert.match(source, /const activeId=await resolveActiveTournamentId\(\)/);
  assert.match(source, /transactionsError/);
  assert.doesNotMatch(source, /rows\.length\s*\?\s*rows\s*:\s*local/);
  assert.doesNotMatch(source, /catch\s*\{\s*setTx\(JSON\.parse\(localStorage/);
});
