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
