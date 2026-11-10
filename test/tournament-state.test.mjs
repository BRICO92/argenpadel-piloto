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




test("la configuración local vigente gana a una caché activa obsoleta", async () => {
  const { chooseActiveTournamentId } = await import("../lib/tournament-state-guards.ts");
  assert.equal(chooseActiveTournamentId("torneo-1", "torneo-2"), "torneo-2");
  assert.equal(chooseActiveTournamentId("torneo-2", "torneo-2"), "torneo-2");
  assert.equal(chooseActiveTournamentId("torneo-2", ""), "torneo-2");
});

test("Supabase activo: la nube siempre prevalece sobre cualquier caché local", async () => {
  const { chooseActiveTournamentId } = await import("../lib/tournament-state-guards.ts");
  assert.equal(chooseActiveTournamentId("torneo-cloud", "torneo-local", true), "torneo-cloud");
  assert.equal(chooseActiveTournamentId("", "torneo-local", true), "");
});

test("Supabase activo: un error al leer el torneo no habilita fallback local", async () => {
  const { resolveCloudActiveTournamentId } = await import("../lib/tournament-state-guards.ts");
  assert.equal(resolveCloudActiveTournamentId({ id: "torneo-cloud" }), "torneo-cloud");
  assert.equal(resolveCloudActiveTournamentId(null), "");
  assert.throws(() => resolveCloudActiveTournamentId({ id: "torneo-local" }, new Error("offline")), /No se pudo resolver/);
});


test("estado compartido: bloquea acceso genérico a claves de torneo sin ID", async () => {
  const { assertSafeSharedStateKey } = await import("../lib/tournament-state-guards.ts");
  assert.throws(() => assertSafeSharedStateKey("pilot_results"), /tournamentId/);
  assert.throws(() => assertSafeSharedStateKey("pilot_results_"), /tournamentId/);
  assert.doesNotThrow(() => assertSafeSharedStateKey("pilot_results_torneo-1"));
  assert.doesNotThrow(() => assertSafeSharedStateKey("active_tournament"));
});
