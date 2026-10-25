import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Cuadro persists match result, schedule, archive, and final tournament status atomically", async () => {
  const source = await readFile("app/cuadro/page.tsx", "utf8");
  const rpc = source.indexOf('supabase.rpc("persist_app_shared_state_batch"');
  const state = source.indexOf('state_key:tournamentSharedKey("pilot_tournament_state",persistenceTournamentId)', rpc);
  const schedule = source.indexOf('state_key:tournamentSharedKey("pilot_schedule",persistenceTournamentId)', rpc);
  const archive = source.indexOf('state_key:"pilot_tournament_archive_"+archiveRecord.id', rpc);
  const active = source.indexOf('state_key:"active_tournament"', rpc);
  assert.ok(rpc >= 0, "the result flow must use the atomic batch RPC");
  assert.ok(state > rpc && schedule > state, "state and schedule must be in the transaction payload");
  assert.ok(archive > schedule && active > archive, "finalization must atomically include archive and active tournament");
  assert.doesNotMatch(source, /upsert\(\{state_key:"active_tournament"/, "final status must not be written later in an unchecked background task");
});
