import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("classification result, schedule, and canonical tournament state persist atomically", async () => {
  const source = await readFile("app/etapa-clasificacion/page.tsx", "utf8");
  const start = source.indexOf('if(supabase){', source.indexOf("const nextTournamentState="));
  const end = source.indexOf('localStorage.setItem(tournamentLocalKey("argenpadel-piloto-results")', start);
  assert.ok(start >= 0 && end > start, "the persistence block must exist");
  const block = source.slice(start, end);
  assert.match(block, /supabase\.rpc\("persist_app_shared_state_batch"/);
  assert.match(block, /state_key:tournamentSharedKey\("pilot_results",persistenceTournamentId\)/);
  assert.match(block, /state_key:tournamentSharedKey\("pilot_schedule",persistenceTournamentId\)/);
  assert.match(block, /state_key:tournamentSharedKey\("pilot_tournament_state",persistenceTournamentId\)/);
  assert.match(block, /if\(!persistenceTournamentId\)throw new Error/);
  assert.match(block, /if\(error\)throw error/);
  assert.doesNotMatch(block, /\.upsert\(/);
  assert.doesNotMatch(block, /pilot_padeliq/);
});
