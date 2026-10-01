import test from "node:test";
import assert from "node:assert/strict";
import { mergePlayerHistoryArchives } from "../lib/player-history-sources.ts";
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
  assert.equal(merged.find((item) => item.id === "torneo-1")?.name, "Archivo Supabase oficial");
  assert.equal(merged.find((item) => item.id === "torneo-2")?.name, "Solo local");

  const history = buildPlayerHistory(101, merged);
  assert.equal(history.tournaments.length, 1);
  assert.equal(history.tournaments.find((item) => item.id === "torneo-1")?.name, "Archivo Supabase oficial");
  assert.equal(history.tournaments.find((item) => item.id === "torneo-1")?.wins, 1);
});
