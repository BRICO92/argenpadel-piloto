import test from "node:test";
import assert from "node:assert/strict";
import { buildInitialTournamentStates } from "./tournament-initial-state.ts";

test("el estado inicial de un torneo queda explícitamente scoped", () => {
 const states = buildInitialTournamentStates("torneo-123", "2026-10-06T01:00:00.000Z");

 for (const [name, value] of Object.entries(states)) {
  assert.equal((value as { tournamentId?: string }).tournamentId, "torneo-123", `${name} debe tener tournamentId`);
 }
 assert.equal(states.tournamentState.phase, "CONFIGURACION");
 assert.deepEqual(states.results.results, []);
 assert.deepEqual(states.schedule.matches, []);
 assert.deepEqual(states.pairs.pairs, []);
});
