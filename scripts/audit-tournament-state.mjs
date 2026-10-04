import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export function auditTournamentData(input) {
  const issues = [];
  const tournaments = Array.isArray(input?.tournaments) ? input.tournaments : [];
  const ids = new Set();
  const add = (severity, code, tournamentId, message) => issues.push({ severity, code, tournamentId: tournamentId || null, message });

  if (!tournaments.length) add("warning", "NO_TOURNEYS", null, "No se encontraron torneos en el archivo de auditoría.");

  for (const tournament of tournaments) {
    const id = String(tournament?.id ?? tournament?.config?.id ?? "");
    if (!id) { add("error", "MISSING_TOURNAMENT_ID", null, "Hay un torneo sin ID."); continue; }
    if (ids.has(id)) add("error", "DUPLICATE_TOURNAMENT_ID", id, "El ID del torneo está repetido.");
    ids.add(id);

    const snapshot = tournament.snapshot || {};
    const state = snapshot.pilot_tournament_state || tournament.state || null;
    const checkScope = (label, value) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return;
      if (value.tournamentId == null || String(value.tournamentId).trim() === "") {
        add("error", "UNSCOPED_TOURNAMENT_STATE", id, label + " no tiene tournamentId explícito.");
        return;
      }
      if (String(value.tournamentId) !== id)
        add("error", "CROSS_TOURNAMENT_STATE", id, label + " pertenece al torneo " + value.tournamentId + ".");
    };
    checkScope("Estado principal", state);
    checkScope("Fixture", snapshot.pilot_fixture || tournament.fixture);
    checkScope("Resultados", snapshot.pilot_results || tournament.results);
    checkScope("Programación", snapshot.pilot_schedule || tournament.schedule);

    const scheduleData = snapshot.pilot_schedule || tournament.schedule;
    const matches = Array.isArray(scheduleData) ? scheduleData : Array.isArray(scheduleData?.matches) ? scheduleData.matches : [];
    const matchIds = new Set();
    for (const match of matches) {
      const matchId = String(match?.id ?? "");
      if (matchId && matchIds.has(matchId)) add("error", "DUPLICATE_MATCH_ID", id, "La programación repite el partido " + matchId + ".");
      if (matchId) matchIds.add(matchId);
      if (match?.tournamentId == null || String(match.tournamentId).trim() === "")
        add("error", "UNSCOPED_TOURNAMENT_STATE", id, "El partido " + matchId + " no tiene tournamentId explícito.");
      else if (String(match.tournamentId) !== id)
        add("error", "CROSS_TOURNAMENT_MATCH", id, "El partido " + matchId + " está asignado al torneo " + match.tournamentId + ".");
      if (match?.aId != null && match?.bId != null && String(match.aId) === String(match.bId))
        add("error", "SAME_PAIR_MATCHUP", id, "El partido " + matchId + " enfrenta a la misma pareja.");
    }

    const results = snapshot.pilot_results || tournament.results;
    const resultRows = Array.isArray(results) ? results : Array.isArray(results?.results) ? results.results : [];
    const resultKeys = new Set();
    const pairIds = new Set(
      Array.isArray(snapshot.pilot_fixture?.pairs || tournament.fixture?.pairs)
        ? (snapshot.pilot_fixture?.pairs || tournament.fixture?.pairs).map((pair) => String(pair?.id ?? "")).filter(Boolean)
        : []
    );
    for (const result of resultRows) {
      const pairA = String(result?.pairA ?? "");
      const pairB = String(result?.pairB ?? "");
      const stage = String(result?.stage ?? "");
      const resultKey = stage + "|" + [pairA, pairB].sort().join("|");
      if (resultKey !== "|" && resultKeys.has(resultKey))
        add("error", "DUPLICATE_RESULT", id, "El resultado " + resultKey + " está repetido.");
      if (resultKey !== "|") resultKeys.add(resultKey);
      if (result?.tournamentId == null || String(result.tournamentId).trim() === "")
        add("error", "UNSCOPED_TOURNAMENT_RESULT", id, "Un resultado no tiene tournamentId explícito.");
      else if (String(result.tournamentId) !== id)
        add("error", "CROSS_TOURNAMENT_RESULT", id, "Un resultado pertenece al torneo " + result.tournamentId + ".");
      if (pairIds.size && pairA && !pairIds.has(pairA))
        add("error", "UNKNOWN_RESULT_PAIR", id, "El resultado referencia la pareja " + pairA + " que no existe en el fixture.");
      if (pairIds.size && pairB && !pairIds.has(pairB))
        add("error", "UNKNOWN_RESULT_PAIR", id, "El resultado referencia la pareja " + pairB + " que no existe en el fixture.");
      if (pairA && pairB && pairA === pairB)
        add("error", "SAME_PAIR_RESULT", id, "Un resultado enfrenta a la misma pareja.");
    }

    const knockout = snapshot.pilot_knockout || state?.knockout || tournament.knockout;
    if (Array.isArray(knockout?.rounds)) {
      knockout.rounds.forEach((round, index) => {
        if (!Array.isArray(round)) add("error", "INVALID_KNOCKOUT_ROUND", id, "La ronda " + (index + 1) + " no es una lista.");
        else round.forEach((match, matchIndex) => {
          if (match?.winner != null && match?.a?.id != null && match?.b?.id != null &&
              ![String(match.a.id), String(match.b.id)].includes(String(match.winner)))
            add("error", "INVALID_KNOCKOUT_WINNER", id, "El ganador del cruce " + (index + 1) + "." + (matchIndex + 1) + " no participa en ese partido.");
        });
      });
    }
  }
  return { ok: !issues.some(issue => issue.severity === "error"), totalTournaments: tournaments.length, issues };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const file = process.argv[2];
  if (!file) {
    console.error("Uso: npm run audit:tournaments -- archivo-auditoria.json");
    process.exitCode = 2;
  } else {
    try {
      const report = auditTournamentData(JSON.parse(fs.readFileSync(file, "utf8")));
      console.log(JSON.stringify(report, null, 2));
      if (!report.ok) process.exitCode = 1;
    } catch (error) {
      console.error("No se pudo leer el archivo:", error instanceof Error ? error.message : error);
      process.exitCode = 2;
    }
  }
}
