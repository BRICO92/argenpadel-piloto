import test from "node:test";
import assert from "node:assert/strict";
import { auditTournamentData } from "./audit-tournament-state.mjs";

test("acepta torneos aislados y sin inconsistencias", () => {
  const result = auditTournamentData({ tournaments: [
    { id: "uno", state: { tournamentId: "uno" }, schedule: [{ id: 1, tournamentId: "uno", aId: 1, bId: 2 }] },
    { id: "dos", state: { tournamentId: "dos" }, schedule: [{ id: 1, tournamentId: "dos", aId: 3, bId: 4 }] }
  ]});
  assert.equal(result.ok, true);
  assert.equal(result.issues.length, 0);
});

test("detecta estado y partidos cruzados, IDs duplicados y pareja contra sí misma", () => {
  const result = auditTournamentData({ tournaments: [
    { id: "uno", state: { tournamentId: "dos" }, schedule: [
      { id: 7, tournamentId: "dos", aId: 1, bId: 1 },
      { id: 7, tournamentId: "uno", aId: 2, bId: 3 }
    ]}
  ]});
  assert.equal(result.ok, false);
  assert.deepEqual(result.issues.map(x => x.code), [
    "CROSS_TOURNAMENT_STATE", "CROSS_TOURNAMENT_MATCH", "SAME_PAIR_MATCHUP", "DUPLICATE_MATCH_ID"
  ]);
});

test("detecta resultados duplicados, cruzados y con parejas inexistentes", () => {
  const result = auditTournamentData({ tournaments: [{
    id: "uno",
    state: { tournamentId: "uno" },
    fixture: { tournamentId: "uno", pairs: [{ id: 1 }, { id: 2 }] },
    results: [
      { stage: 1, pairA: 1, pairB: 2, tournamentId: "uno" },
      { stage: 1, pairA: 2, pairB: 1, tournamentId: "uno" },
      { stage: 2, pairA: 1, pairB: 3, tournamentId: "uno" },
      { stage: 3, pairA: 1, pairB: 2, tournamentId: "dos" }
    ]
  }]});
  assert.equal(result.ok, false);
  assert.deepEqual(result.issues.map(x => x.code), [
    "DUPLICATE_RESULT",
    "UNKNOWN_RESULT_PAIR",
    "CROSS_TOURNAMENT_RESULT"
  ]);
});

test("detecta ganador que no pertenece al cruce", () => {
  const result = auditTournamentData({ tournaments: [
    { id: "uno", knockout: { rounds: [[{ a: { id: 1 }, b: { id: 2 }, winner: 3 }]] } }
  ]});
  assert.equal(result.ok, false);
  assert.equal(result.issues[0].code, "INVALID_KNOCKOUT_WINNER");
});


test("detecta estado de torneo sin tournamentId explícito", () => {
  const result = auditTournamentData({ tournaments: [
    { id: "uno", state: { phase: "EN_CURSO" }, schedule: [{ id: 1, tournamentId: "uno", aId: 1, bId: 2 }] }
  ]});
  assert.equal(result.ok, false);
  assert.equal(result.issues[0].code, "UNSCOPED_TOURNAMENT_STATE");
});

test("detecta programación sin tournamentId explícito", () => {
  const result = auditTournamentData({ tournaments: [
    { id: "uno", state: { tournamentId: "uno" }, schedule: [{ id: 1, aId: 1, bId: 2 }] }
  ]});
  assert.equal(result.ok, false);
  assert.equal(result.issues[0].code, "UNSCOPED_TOURNAMENT_STATE");
});
