import test from "node:test";
import assert from "node:assert/strict";
import { mergePlayerHistoryArchives } from "../lib/player-history-sources.ts";

test("consolida archivos históricos locales y Supabase sin duplicar y prioriza Supabase", () => {
  const localArchives = [
    {
      id: "torneo-1",
      name: "Copia local",
      phase: "FINALIZADO",
      finalizedAt: "2026-10-01T20:00:00.000Z",
    },
    {
      id: "torneo-2",
      name: "Solo local",
      phase: "FINALIZADO",
      finalizedAt: "2026-10-02T20:00:00.000Z",
    },
    {
      id: "torneo-no-finalizado",
      name: "No debe entrar",
      phase: "CUADRO",
    },
  ];

  const supabaseRows = [
    {
      state_key: "pilot_tournament_archive_torneo-1",
      data: {
        id: "torneo-1",
        name: "Copia Supabase",
        phase: "FINALIZADO",
        finalizedAt: "2026-10-01T21:00:00.000Z",
      },
    },
    {
      state_key: "pilot_tournament_archive_torneo-3",
      data: {
        id: "torneo-3",
        name: "Solo Supabase",
        finalizedAt: "2026-10-03T20:00:00.000Z",
      },
    },
    {
      state_key: "pilot_tournament_archive-torneo-4",
      data: {
        id: "torneo-4",
        name: "Clave incorrecta",
        phase: "FINALIZADO",
        finalizedAt: "2026-10-04T20:00:00.000Z",
      },
    },
  ];

  const merged = mergePlayerHistoryArchives(localArchives, supabaseRows);

  assert.deepEqual(merged.map((archive) => archive.id), [
    "torneo-1",
    "torneo-2",
    "torneo-3",
  ]);
  assert.equal(merged.find((archive) => archive.id === "torneo-1")?.name, "Copia Supabase");
  assert.equal(merged.filter((archive) => archive.id === "torneo-1").length, 1);
  assert.equal(merged.some((archive) => archive.id === "torneo-4"), false);
  assert.equal(merged.some((archive) => archive.id === "torneo-no-finalizado"), false);
});
