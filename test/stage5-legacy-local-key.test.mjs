import test from "node:test";
import assert from "node:assert/strict";

test("la migración local legacy usa la clave local centralizada", async () => {
  const { buildTournamentLocalKey } = await import("../lib/tournament-state-guards.ts");

  assert.equal(
    buildTournamentLocalKey("argenpadel-piloto-results", "torneo-123"),
    "argenpadel-piloto-results-torneo-123"
  );
  assert.equal(
    buildTournamentLocalKey("argenpadel-piloto-fixture", "torneo-123"),
    "argenpadel-piloto-fixture-torneo-123"
  );
  assert.throws(
    () => buildTournamentLocalKey("argenpadel-piloto-results", ""),
    /tournamentId/
  );
});
