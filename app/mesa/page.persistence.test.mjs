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


test("un partido EN_JUEGO no puede modificarse ni volver a iniciarse desde la agenda", async () => {
  const source = await readFile("app/mesa/page.tsx", "utf8");
  const editStart = source.indexOf("const editMatch=async");
  const editEnd = source.indexOf(";\n const notify=", editStart);
  assert.ok(editStart >= 0 && editEnd > editStart, "editMatch must exist");
  const editBlock = source.slice(editStart, editEnd);
  assert.match(editBlock, /scheduledStatus\(target\)==="EN_JUEGO"/);
  const suggestionStart = source.indexOf("const applySuggestion=");
  const suggestionEnd = source.indexOf(";\n const generateAutoSchedule", suggestionStart);
  assert.ok(suggestionStart >= 0 && suggestionEnd > suggestionStart, "applySuggestion must exist");
  assert.match(source.slice(suggestionStart, suggestionEnd), /scheduledStatus\(target\)==="EN_JUEGO"/);
  const startStart = source.indexOf("const startMatch=async");
  const startEnd = source.indexOf(";\n  const applySuggestion", startStart);
  assert.ok(startStart >= 0 && startEnd > startStart, "startMatch must exist");
  assert.match(source.slice(startStart, startEnd), /scheduledStatus\(target\)==="EN_JUEGO"/);
});
