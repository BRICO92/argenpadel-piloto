import { supabase } from "./supabase";

let resolvedActiveTournamentId = "";
let migratedSharedTournamentId = "";
let sharedMigrationInFlight: Promise<void> | null = null;

const legacySharedKeys = [
  "pilot_fixture",
  "pilot_results",
  "pilot_schedule",
  "pilot_tournament_state",
  "pilot_knockout",
  "pilot_padeliq",
  "pilot_pairs"
];

/**
 * A legacy shared row is safe to migrate only when it explicitly identifies
 * the same tournament that is currently active. An unscoped legacy row is
 * ambiguous once multiple tournaments exist and must never be copied into
 * another tournament by inference.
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

async function migrateLegacySharedState(tournamentId: string): Promise<void> {
  const client = supabase;
  if (!client || !tournamentId || migratedSharedTournamentId === tournamentId) return;
  if (sharedMigrationInFlight) {
    await sharedMigrationInFlight;
    if (migratedSharedTournamentId === tournamentId) return;
  }
  sharedMigrationInFlight = (async () => {
    const scopedKeys = legacySharedKeys.map((key) => `${key}_${tournamentId}`);
    const [{ data: legacyRows, error: legacyError }, { data: scopedRows, error: scopedError }] = await Promise.all([
      client.from("app_shared_state").select("state_key,data").in("state_key", legacySharedKeys),
      client.from("app_shared_state").select("state_key").in("state_key", scopedKeys)
    ]);
    if (legacyError || scopedError) return;
    const existing = new Set((scopedRows || []).map((row: any) => String(row.state_key)));
    const pending = (legacyRows || []).filter((row: any) => {
      if (existing.has(`${row.state_key}_${tournamentId}`)) return false;
      // Legacy data without an explicit tournament ID is ambiguous and is
      // intentionally left untouched rather than risking cross-tournament contamination.
      return shouldMigrateLegacySharedRecord(row.data, tournamentId);
    });
    const updatedAt = new Date().toISOString();
    const writes = await Promise.all(pending.map((row: any) => {
      const value = row.data;
      const data = value && typeof value === "object" && !Array.isArray(value)
        ? { ...value, tournamentId: value.tournamentId || tournamentId }
        : value;
      return client.from("app_shared_state").upsert({
        state_key: `${row.state_key}_${tournamentId}`,
        data,
        updated_at: updatedAt
      }, { onConflict: "state_key" });
    }));
    if (!writes.some((write: any) => write.error)) migratedSharedTournamentId = tournamentId;
  })();
  try {
    await sharedMigrationInFlight;
  } finally {
    sharedMigrationInFlight = null;
  }
}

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
        let localId = "";
        if (typeof window !== "undefined") {
          try {
            const localConfig = JSON.parse(localStorage.getItem("argenpadel-pilot-config") || "{}");
            localId = String(localConfig.id || localConfig.createdAt || "");
            if (!localId || localId === id) migrateLegacyLocalState(id);
            if (localId !== id && config && typeof config === "object") {
              localStorage.setItem("argenpadel-pilot-config", JSON.stringify(config));
            }
          } catch {
            // La configuración compartida sigue siendo la referencia activa.
          }
        }
        await migrateLegacySharedState(id);
        return id;
      }
    } catch {
      // Si no hay conexión, se usa la configuración local disponible.
    }
  }
  resolvedActiveTournamentId = getActiveTournamentId();
  return resolvedActiveTournamentId;
}
