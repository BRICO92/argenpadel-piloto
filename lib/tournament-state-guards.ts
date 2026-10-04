export function shouldMigrateLegacySharedState(data: unknown, tournamentId: string): boolean {
  if (!tournamentId) return false;
  if (!data || typeof data !== "object" || Array.isArray(data)) return true;
  const legacyTournamentId = String((data as { tournamentId?: unknown }).tournamentId || "");
  return !legacyTournamentId || legacyTournamentId === tournamentId;
}
