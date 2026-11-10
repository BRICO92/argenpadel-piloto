/**
 * Returns true only when legacy shared data explicitly belongs to the
 * currently active tournament. Unscoped legacy data is ambiguous once
 * multiple tournaments exist and must never be migrated by inference.
 */
export function shouldMigrateLegacySharedState(data: unknown, tournamentId: string): boolean {
  if (!tournamentId || !data || typeof data !== "object" || Array.isArray(data)) return false;
  const legacyTournamentId = String((data as { tournamentId?: unknown }).tournamentId || "");
  return legacyTournamentId === tournamentId;
}


const TOURNAMENT_SHARED_BASES = new Set(["pilot_fixture","pilot_results","pilot_schedule","pilot_tournament_state","pilot_knockout","pilot_padeliq","pilot_pairs"]);

export function buildTournamentSharedKey(base: string, tournamentId: string): string {
  if (!TOURNAMENT_SHARED_BASES.has(base)) return base;
  if (!tournamentId) throw new Error("No se puede generar una clave global de torneo sin tournamentId");
  return base + "_" + tournamentId;
}


const TOURNAMENT_LOCAL_BASES = new Set([
  "argenpadel-piloto-fixture",
  "argenpadel-piloto-results",
  "argenpadel-piloto-schedule",
  "argenpadel-piloto-tournament-state",
  "argenpadel-piloto-knockout",
  "argenpadel-piloto-padeliq",
  "argenpadel-piloto-pairs",
]);

export function buildTournamentLocalKey(base: string, tournamentId: string): string {
  if (!TOURNAMENT_LOCAL_BASES.has(base)) return base;
  if (!tournamentId) throw new Error("No se puede generar una clave local de torneo sin tournamentId");
  return base + "-" + tournamentId;
}


export function chooseActiveTournamentId(resolvedId: string, localId: string, cloudEnabled = false): string {
  if (cloudEnabled) return resolvedId;
  return resolvedId && (!localId || resolvedId === localId) ? resolvedId : localId;
}

/**
 * Resolve the canonical tournament from the cloud response.
 * A failed cloud read must never silently select a local cached tournament.
 */
export function resolveCloudActiveTournamentId(config: unknown, error?: unknown): string {
  if (error) throw new Error("No se pudo resolver el torneo activo en Supabase.");
  if (!config || typeof config !== "object" || Array.isArray(config)) return "";
  const value = config as { id?: unknown; createdAt?: unknown };
  return String(value.id || value.createdAt || "");
}


/**
 * Rejects direct access to protected tournament keys without an ID suffix.
 * Generic shared-state helpers must not bypass tournament scoping.
 */
export function assertSafeSharedStateKey(key: string): void {
  for (const base of TOURNAMENT_SHARED_BASES) {
    if (key === base || key === base + "_") {
      throw new Error("No se puede acceder a estado de torneo sin tournamentId");
    }
  }
}
