import test from "node:test";
import assert from "node:assert/strict";
import { mergeTournamentResults, replaceTournamentResult, tournamentResultKey, tournamentResultPairKey } from "../lib/tournament-results.ts";

test("resultados: mismo partido se identifica aunque cambie el orden de las parejas", () => {
  assert.equal(tournamentResultKey({ stage: 1, pairA: 2, pairB: 1 }), "1|1|2");
  assert.equal(tournamentResultKey({ stage: 1, pairA: 1, pairB: 2 }), "1|1|2");
});

test("resultados: la corrección reemplaza el anterior y no duplica el partido", () => {
  const original = { id: 10, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 2, status: "FINALIZADO" };
  const corrected = { id: 10, stage: 1, pairA: 2, pairB: 1, scoreA: 6, scoreB: 4, status: "FINALIZADO" };
  const merged = replaceTournamentResult([original], corrected);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].scoreA, 6);
  assert.equal(merged[0].scoreB, 4);
  assert.equal(merged[0].pairA, 2);
});

test("resultados: Supabase/canónico/local se fusionan sin duplicar partidos", () => {
  const a = { stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 2 };
  const b = { stage: 1, pairA: 2, pairB: 1, scoreA: 6, scoreB: 3 };
  const c = { stage: 2, pairA: 1, pairB: 2, scoreA: 6, scoreB: 4 };
  const merged = mergeTournamentResults([a], [b], [c]);
  assert.equal(merged.length, 2);
  assert.equal(merged.find(r => r.stage === 1)?.scoreB, 3);
  assert.equal(merged.find(r => r.stage === 2)?.scoreB, 4);
});


test("resultados: la identidad de pareja es estable para Mesa aunque se invierta el orden", () => {
  assert.equal(tournamentResultPairKey({ pairA: 7, pairB: 3 }), "3|7");
  assert.equal(tournamentResultPairKey({ pairA: 3, pairB: 7 }), "3|7");
});


test("estado legado: nunca migra un registro sin torneo explícito", () => {
  assert.equal(shouldMigrateLegacySharedState({ results: [] }, "torneo-1"), false);
});

test("estado legado: nunca migra un registro de otro torneo", () => {
  assert.equal(shouldMigrateLegacySharedState({ tournamentId: "torneo-2" }, "torneo-1"), false);
});

test("estado legado: migra cuando el ID coincide exactamente", () => {
  assert.equal(shouldMigrateLegacySharedState({ tournamentId: "torneo-1" }, "torneo-1"), true);
});

test("estado legado: no migra datos primitivos aunque exista torneo activo", () => {
  assert.equal(shouldMigrateLegacySharedState(null, "torneo-1"), false);
  assert.equal(shouldMigrateLegacySharedState("legacy", "torneo-1"), false);
});
