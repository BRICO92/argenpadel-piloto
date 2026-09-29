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

test("detecta partidos duplicados y parejas enfrentándose a sí mismas", () => {
  const report = auditTournamentData({
    tournaments: [{
      id: "torneo-a",
      schedule: [
        { id: 10, aId: 2, bId: 2 },
        { id: 10, aId: 1, bId: 3 }
      ]
    }]
  });
  assert.equal(report.ok, false);
  assert.ok(report.issues.some(issue => issue.code === "DUPLICATE_MATCH_ID"));
  assert.ok(report.issues.some(issue => issue.code === "SAME_PAIR_MATCHUP"));
});

test("detecta rondas de cuadro con estructura inválida", () => {
  const report = auditTournamentData({
    tournaments: [{ id: "torneo-a", knockout: { rounds: [null] } }]
  });
  assert.equal(report.ok, false);
  assert.ok(report.issues.some(issue => issue.code === "INVALID_KNOCKOUT_ROUND"));
});

test("detecta partido de programación asignado a otro torneo", () => {
  const report = auditTournamentData({
    tournaments: [{
      id: "torneo-a",
      schedule: [{ id: 1, tournamentId: "torneo-b", aId: 1, bId: 2 }]
    }]
  });
  assert.equal(report.ok, false);
  assert.ok(report.issues.some(issue => issue.code === "CROSS_TOURNAMENT_MATCH"));
});
