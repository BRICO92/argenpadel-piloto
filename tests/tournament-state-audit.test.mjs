import test from "node:test";
import assert from "node:assert/strict";
import { auditTournamentData } from "../scripts/audit-tournament-state.mjs";

test("acepta snapshots correctamente aislados por torneo", () => {
  const report = auditTournamentData({
    tournaments: [{
      id: "torneo-a",
      snapshot: {
        pilot_tournament_state: { tournamentId: "torneo-a" },
        pilot_fixture: { tournamentId: "torneo-a" },
        pilot_results: { tournamentId: "torneo-a", results: [] },
        pilot_schedule: { tournamentId: "torneo-a", matches: [] }
      }
    }]
  });
  assert.equal(report.ok, true);
  assert.equal(report.issues.length, 0);
});

test("detecta datos de otro torneo dentro de un snapshot", () => {
  const report = auditTournamentData({
    tournaments: [{
      id: "torneo-a",
      snapshot: { pilot_tournament_state: { tournamentId: "torneo-b" } }
    }]
  });
  assert.equal(report.ok, false);
  assert.ok(report.issues.some(issue => issue.code === "CROSS_TOURNAMENT_STATE"));
});

test("detecta IDs de torneo duplicados", () => {
  const report = auditTournamentData({ tournaments: [{ id: "x" }, { id: "x" }] });
  assert.equal(report.ok, false);
  assert.ok(report.issues.some(issue => issue.code === "DUPLICATE_TOURNAMENT_ID"));
});

test("detecta ganadores que no participan del cruce", () => {
  const report = auditTournamentData({
    tournaments: [{
      id: "torneo-a",
      knockout: { rounds: [[{ a: { id: 1 }, b: { id: 2 }, winner: 3 }]] }
    }]
  });
  assert.equal(report.ok, false);
  assert.ok(report.issues.some(issue => issue.code === "INVALID_KNOCKOUT_WINNER"));
});
