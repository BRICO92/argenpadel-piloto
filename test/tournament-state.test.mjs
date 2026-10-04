import test from "node:test";
import assert from "node:assert/strict";
import { shouldMigrateLegacySharedState } from "../lib/tournament-state-guards.ts";

test("estado legado: permite migrar un registro sin torneo explícito al torneo activo", () => {
  assert.equal(shouldMigrateLegacySharedState({ results: [] }, "torneo-1"), true);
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

test("estado legado: datos primitivos se consideran migrables solo con torneo activo", () => {
  assert.equal(shouldMigrateLegacySharedState(null, "torneo-1"), true);
  assert.equal(shouldMigrateLegacySharedState("legacy", "torneo-1"), true);
});
