import test from "node:test";
import assert from "node:assert/strict";
import { shouldMigrateLegacySharedState } from "../lib/tournament-state-guards.ts";

test("estado legado: nunca migra un registro sin torneo explícito", () => {
  assert.equal(shouldMigrateLegacySharedState({ results: [] }, "torneo-1"), false);
});

test("estado legado: permite migrar cuando el ID coincide exactamente", () => {
  assert.equal(shouldMigrateLegacySharedState({ tournamentId: "torneo-1" }, "torneo-1"), true);
});

test("estado legado: bloquea migración cuando pertenece a otro torneo", () => {
  assert.equal(shouldMigrateLegacySharedState({ tournamentId: "torneo-2" }, "torneo-1"), false);
});

test("estado legado: no migra sin un torneo activo", () => {
  assert.equal(shouldMigrateLegacySharedState({ results: [] }, ""), false);
});

test("estado legado: datos primitivos no se consideran migrables", () => {
  assert.equal(shouldMigrateLegacySharedState(null, "torneo-1"), false);
  assert.equal(shouldMigrateLegacySharedState("legacy", "torneo-1"), false);
});


test("claves de torneo: nunca crea una clave global sin ID", async () => {
  const { buildTournamentSharedKey } = await import("../lib/tournament-state-guards.ts");
  assert.equal(buildTournamentSharedKey("pilot_results", "torneo-1"), "pilot_results_torneo-1");
  assert.throws(() => buildTournamentSharedKey("pilot_results", ""), /tournamentId/);
});

test("claves globales legítimas siguen siendo globales", async () => {
  const { buildTournamentSharedKey } = await import("../lib/tournament-state-guards.ts");
  assert.equal(buildTournamentSharedKey("active_tournament", ""), "active_tournament");
});


test("claves locales de torneo: nunca crea una clave global sin ID", async () => {
  const { buildTournamentLocalKey } = await import("../lib/tournament-state-guards.ts");
  assert.equal(buildTournamentLocalKey("argenpadel-piloto-results", "torneo-1"), "argenpadel-piloto-results-torneo-1");
  assert.throws(() => buildTournamentLocalKey("argenpadel-piloto-results", ""), /tournamentId/);
});

test("claves locales legítimas siguen siendo globales", async () => {
  const { buildTournamentLocalKey } = await import("../lib/tournament-state-guards.ts");
  assert.equal(buildTournamentLocalKey("argenpadel-pilot-config", ""), "argenpadel-pilot-config");
});


test("getActiveTournamentId no conserva una caché vieja contra la configuración local", async () => {
  const previousWindow = globalThis.window;
  const previousLocalStorage = globalThis.localStorage;
  const store = new Map([["argenpadel-pilot-config", JSON.stringify({ id: "torneo-2" })]]);
  globalThis.window = {};
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
  };
  try {
    const { getActiveTournamentId } = await import("../lib/tournament-state.ts?cache=offline-guard");
    assert.equal(getActiveTournamentId(), "torneo-2");
  } finally {
    globalThis.window = previousWindow;
    globalThis.localStorage = previousLocalStorage;
  }
});
