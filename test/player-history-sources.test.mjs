import test from "node:test";
import assert from "node:assert/strict";
import { buildArchiveLookupIds, mergePlayerHistoryArchives } from "../lib/player-history-sources.ts";
import { buildPlayerHistory } from "../lib/player-history.ts";

test("historial: el archivo de Supabase prevalece sobre el duplicado local", () => {
  const local = [
    { id: "torneo-1", name: "Copia local antigua", finalizedAt: "2026-08-20T18:00:00Z", phase: "FINALIZADO" },
    { id: "torneo-2", name: "Solo local", finalizedAt: "2026-09-01T18:00:00Z", phase: "FINALIZADO" }
  ];
  const supabase = [
    { state_key: "pilot_tournament_archive_torneo-1", data: {
      id: "torneo-1",
      name: "Archivo Supabase oficial",
      finalizedAt: "2026-08-20T19:00:00Z",
      phase: "FINALIZADO",
      fixture: { pairs: [{ id: 1, a: 101, b: 102 }, { id: 2, a: 201, b: 202 }] },
      results: [{ pairA: 1, pairB: 2, scoreA: 6, scoreB: 3, status: "FINALIZADO", date: "2026-08-20" }]
    }}
  ];

  const merged = mergePlayerHistoryArchives(local, supabase);

  assert.equal(merged.length, 2);
  const official = merged.find((item) => item.id === "torneo-1");
  assert.equal(official?.name, "Archivo Supabase oficial");
  assert.equal(official?.fixture?.pairs?.length, 2);
  assert.equal(official?.results?.[0]?.scoreA, 6);
  assert.equal(merged.find((item) => item.id === "torneo-2")?.name, "Solo local");

});


test("historial: las copias locales se resuelven por fecha y los archivos no finalizados se excluyen", () => {
  const merged = mergePlayerHistoryArchives([
    { id: "torneo-3", name: "Local vieja", finalizedAt: "2026-09-10T18:00:00Z", phase: "FINALIZADO" },
    { id: "torneo-3", name: "Local nueva", finalizedAt: "2026-09-10T20:00:00Z", phase: "FINALIZADO" },
    { id: "torneo-4", name: "Activo", phase: "EN_CURSO" }
  ], []);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].name, "Local nueva");
});

test("historial: una fila de Supabase con ID distinto no puede contaminar otro torneo", () => {
  const merged = mergePlayerHistoryArchives([], [{
    state_key: "pilot_tournament_archive-torneo-5",
    data: { id: "torneo-6", name: "Incorrecto", finalizedAt: "2026-09-12T18:00:00Z", phase: "FINALIZADO" }
  }]);
  assert.equal(merged.length, 0);
});


test("historial: las filas de Supabase deben usar la clave canónica del archivo", () => {
  const merged = mergePlayerHistoryArchives([], [{
    state_key: "pilot_tournament_archive_torneo-7",
    data: { id: "torneo-7", name: "Oficial", finalizedAt: "2026-09-15T18:00:00Z", phase: "FINALIZADO" }
  }, {
    state_key: "torneo-8",
    data: { id: "torneo-8", name: "Clave no canónica", finalizedAt: "2026-09-15T19:00:00Z", phase: "FINALIZADO" }
  }]);
  assert.deepEqual(merged.map((item) => item.id), ["torneo-7"]);
});


test("historial: la resolución de IDs es única y elimina duplicados entre fuentes", () => {
  const ids = buildArchiveLookupIds(
    [{ id: "local-1" }, { id: "compartido" }],
    [{ id: "compartido" }, { id: "cloud-2" }],
    [{ id: "local-1" }, { id: "archive-3" }],
  );
  assert.deepEqual(ids, ["local-1", "compartido", "cloud-2", "archive-3"]);
});

test("historial: el perfil consume resultados del archivo final y conserva la evolución entre torneos", () => {
  const history = buildPlayerHistory(101, [
    {
      id: "torneo-final",
      name: "Final Nacional",
      finalizedAt: "2026-09-20T18:00:00Z",
      phase: "FINALIZADO",
      fixture: {
        pairs: [
          { id: 1, a: 101, b: 102 },
          { id: 2, a: 201, b: 202 }
        ]
      },
      results: [
        { pairA: 1, pairB: 2, scoreA: 6, scoreB: 3, status: "FINALIZADO", date: "2026-09-20" }
      ]
    }
  ]);

  assert.equal(history.tournaments.length, 1);
  assert.equal(history.tournaments[0].id, "torneo-final");
  assert.equal(history.matches, 1);
  assert.equal(history.wins, 1);
  assert.equal(history.losses, 0);
  assert.equal(history.gf, 6);
  assert.equal(history.gc, 3);
  assert.ok(history.evolution.length >= 1);
  assert.equal(history.rating, history.tournaments[0].rating);
});
