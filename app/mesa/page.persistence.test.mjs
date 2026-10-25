import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("schedule and canonical tournament state persist in one transaction", async () => {
  const source = await readFile("app/mesa/page.tsx", "utf8");
  const start = source.indexOf("const persistSchedule=async");
  const end = source.indexOf(";\n useEffect", start);
  assert.ok(start >= 0 && end > start, "persistSchedule must exist");
  const block = source.slice(start, end);
  assert.match(block, /supabase\.rpc\("persist_app_shared_state_batch"/);
  assert.match(block, /state_key:tournamentSharedKey\("pilot_schedule",tournamentId\)/);
  assert.match(block, /state_key:tournamentSharedKey\("pilot_tournament_state",tournamentId\)/);
  assert.match(block, /if\(error\)throw error/);
  assert.doesNotMatch(block, /\.upsert\(/);
});
