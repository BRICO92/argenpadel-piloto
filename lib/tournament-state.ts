import { supabase } from "./supabase";

let resolvedActiveTournamentId = "";

export function getActiveTournamentId(): string {
  if (resolvedActiveTournamentId) return resolvedActiveTournamentId;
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

export async function resolveActiveTournamentId(): Promise<string> {
  if (supabase) {
    try {
      const { data, error } = await supabase.from("app_shared_state").select("data").eq("state_key", "active_tournament").maybeSingle();
      const config = data?.data;
      const id = String(config?.id || config?.createdAt || "");
      if (!error && id) {
        resolvedActiveTournamentId = id;
        return id;
      }
    } catch {
      // Si no hay conexión, se usa la configuración local disponible.
    }
  }
  resolvedActiveTournamentId = getActiveTournamentId();
  return resolvedActiveTournamentId;
}
