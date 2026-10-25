import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Cuadro persists match result, schedule, archive, and final tournament status atomically", async () => {
  const source = await readFile("app/cuadro/page.tsx", "utf8");
  const batchStart = source.indexOf("const entries=[", source.indexOf("const persistenceTournamentId"));
  const state = source.indexOf('state_key:tournamentSharedKey("pilot_tournament_state",persistenceTournamentId)', batchStart);
  const schedule = source.indexOf('state_key:tournamentSharedKey("pilot_schedule",persistenceTournamentId)', batchStart);
  const archive = source.indexOf('state_key:"pilot_tournament_archive_"+archiveRecord.id', batchStart);
  const active = source.indexOf('state_key:"active_tournament"', batchStart);
  const rpc = source.indexOf('supabase.rpc("persist_app_shared_state_batch"', batchStart);
  assert.ok(batchStart >= 0, "the batch payload must be defined");
  assert.ok(state > batchStart && schedule > state, "state and schedule must be in the transaction payload");
  assert.ok(archive > schedule && active > archive && rpc > active, "finalization must atomically include archive and active tournament");
  assert.doesNotMatch(source, /upsert\(\{state_key:"active_tournament"/, "final status must not be written later in an unchecked background task");
});
