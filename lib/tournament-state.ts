import { supabase } from "./supabase";

let resolvedActiveTournamentId = "";

const legacyLocalKeys = [
  "argenpadel-piloto-fixture",
  "argenpadel-piloto-results",
  "argenpadel-piloto-schedule",
  "argenpadel-piloto-tournament-state",
  "argenpadel-piloto-knockout",
  "argenpadel-piloto-padeliq",
  "argenpadel-piloto-tournament-status",
  "argenpadel-piloto-champion"
];

function migrateLegacyLocalState(tournamentId: string): void {
  if (typeof window === "undefined" || !tournamentId) return;
  try {
    const config = JSON.parse(localStorage.getItem("argenpadel-pilot-config") || "{}");
    const configuredId = String(config.id || config.createdAt || "");
    if (configuredId !== tournamentId) return;
    for (const baseKey of legacyLocalKeys) {
      const scopedKey = `${baseKey}-${tournamentId}`;
      if (localStorage.getItem(scopedKey) !== null) continue;
      const legacyValue = localStorage.getItem(baseKey);
      if (legacyValue !== null) localStorage.setItem(scopedKey, legacyValue);
    }
  } catch {
    // El estado local legado queda intacto si no puede migrarse.
  }
}

export function getActiveTournamentId(): string {
  if (typeof window === "undefined") return "";
  let localId = "";
  try {
    const config = JSON.parse(localStorage.getItem("argenpadel-pilot-config") || "{}");
    localId = String(config.id || config.createdAt || "");
  } catch {
    // Si la configuración local está dañada, se usa el ID compartido resuelto.
  }
  if (localId && (!resolvedActiveTournamentId || resolvedActiveTournamentId === localId)) {
    migrateLegacyLocalState(localId);
  }
  return resolvedActiveTournamentId || localId;
}

export function tournamentSharedKey(base: string, tournamentId = getActiveTournamentId()): string {
  return tournamentId ? `${base}_${tournamentId}` : base;
}

export function tournamentLocalKey(base: string, tournamentId = getActiveTournamentId()): string {
  return tournamentId ? `${base}-${tournamentId}` : base;
}

export async function resolveActiveTournamentId(): Promise<string> {
  if (supabase) {
    try {
      const { data, error } = await supabase.from("app_shared_state").select("data").eq("state_key", "active_tournament").maybeSingle();
      const config = data?.data;
      const id = String(config?.id || config?.createdAt || "");
      if (!error && id) {
        resolvedActiveTournamentId = id;
        migrateLegacyLocalState(id);
        return id;
      }
    } catch {
      // Si no hay conexión, se usa la configuración local disponible.
    }
  }
  resolvedActiveTournamentId = getActiveTournamentId();
  return resolvedActiveTournamentId;
}
