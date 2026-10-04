/**
 * Returns true only when legacy shared data explicitly belongs to the
 * currently active tournament. Unscoped legacy data is ambiguous once
 * multiple tournaments exist and must never be migrated by inference.
 */
export function shouldMigrateLegacySharedRecord(
  data: unknown,
  tournamentId: string,
): boolean {
  if (!tournamentId || !data || typeof data !== "object" || Array.isArray(data)) {
    return false;
  }
  return String((data as { tournamentId?: unknown }).tournamentId || "") === tournamentId;
}
