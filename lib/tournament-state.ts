export function getActiveTournamentId(): string {
  if (typeof window === "undefined") return "";
  try {
    const config = JSON.parse(localStorage.getItem("argenpadel-pilot-config") || "{}");
    return String(config.id || config.createdAt || "");
  } catch {
    return "";
  }
}

export function tournamentSharedKey(base: string, tournamentId = getActiveTournamentId()): string {
  return tournamentId ? `${base}_${tournamentId}` : base;
}

export function tournamentLocalKey(base: string, tournamentId = getActiveTournamentId()): string {
  return tournamentId ? `${base}-${tournamentId}` : base;
}
