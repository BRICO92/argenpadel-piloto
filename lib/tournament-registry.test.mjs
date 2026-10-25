import test from "node:test";
import assert from "node:assert/strict";
import { mergeTournamentRegistry } from "./tournament-registry.mjs";

test("cloud snapshots override stale local entries for the same tournament", () => {
  const result = mergeTournamentRegistry(
    [{ id: "t1", phase: "CONFIGURACION", snapshot: { version: 1 } }],
    [{ id: "t1", phase: "FINALIZADO", snapshot: { version: 2 }, champion: "Pareja 1" }],
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].phase, "FINALIZADO");
  assert.deepEqual(result[0].snapshot, { version: 2 });
  assert.equal(result[0].champion, "Pareja 1");
});

test("registry merge retains local-only and cloud-only tournaments", () => {
  const result = mergeTournamentRegistry(
    [{ id: "local-only", name: "Local" }, { id: "shared", name: "Stale" }],
    [{ id: "cloud-only", name: "Cloud" }, { id: "shared", name: "Authoritative" }],
  );
  assert.deepEqual(result.map((item) => item.id), ["local-only", "shared", "cloud-only"]);
  assert.equal(result.find((item) => item.id === "shared").name, "Authoritative");
});

test("registry merge ignores invalid entries and normalizes IDs", () => {
  const result = mergeTournamentRegistry([null, {}, { id: 7, name: "Local" }], [{ id: "7", phase: "EN CURSO" }]);
  assert.equal(result.length, 1);
  assert.equal(result[0].id, "7");
  assert.equal(result[0].name, "Local");
  assert.equal(result[0].phase, "EN CURSO");
});
