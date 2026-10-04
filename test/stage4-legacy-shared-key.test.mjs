import test from "node:test";
import assert from "node:assert/strict";

test("las claves legacy de Supabase usan el helper central de torneo", async () => {
  const { buildTournamentSharedKey } = await import("../lib/tournament-state-guards.ts");
  assert.equal(
    buildTournamentSharedKey("pilot_results", "torneo-123"),
    "pilot_results_torneo-123"
  );
  assert.equal(
    buildTournamentSharedKey("pilot_fixture", "torneo-123"),
    "pilot_fixture_torneo-123"
  );
  assert.throws(
    () => buildTournamentSharedKey("pilot_results", ""),
    /tournamentId/
  );
});
