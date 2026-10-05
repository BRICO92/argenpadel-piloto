import { supabase } from "./supabase";
import { buildTournamentLocalKey, buildTournamentSharedKey, chooseActiveTournamentId, shouldMigrateLegacySharedState } from "./tournament-state-guards";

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

async function migrateLegacySharedState(tournamentId: string): Promise<void> {
  const client = supabase;
  if (!client || !tournamentId || migratedSharedTournamentId === tournamentId) return;
  if (sharedMigrationInFlight) {
    await sharedMigrationInFlight;
    if (migratedSharedTournamentId === tournamentId) return;
  }
  sharedMigrationInFlight = (async () => {
    const scopedKeys = legacySharedKeys.map((key) => buildTournamentSharedKey(key, tournamentId));
    const [{ data: legacyRows, error: legacyError }, { data: scopedRows, error: scopedError }] = await Promise.all([
      client.from("app_shared_state").select("state_key,data").in("state_key", legacySharedKeys),
      client.from("app_shared_state").select("state_key").in("state_key", scopedKeys)
    ]);
    if (legacyError || scopedError) return;
    const existing = new Set((scopedRows || []).map((row: any) => String(row.state_key)));
    const pending = (legacyRows || []).filter((row: any) => {
      if (existing.has(buildTournamentSharedKey(row.state_key, tournamentId))) return false;
      // Never migrate an explicitly scoped legacy record into a different tournament.
      return shouldMigrateLegacySharedState(row.data, tournamentId);
    });
    const updatedAt = new Date().toISOString();
    const writes = await Promise.all(pending.map((row: any) => {
      const value = row.data;
      const data = value && typeof value === "object" && !Array.isArray(value)
        ? { ...value, tournamentId: value.tournamentId || tournamentId }
        : value;
      return client.from("app_shared_state").upsert({
        state_key: buildTournamentSharedKey(row.state_key, tournamentId),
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
      const scopedKey = buildTournamentLocalKey(baseKey, tournamentId);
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
  return chooseActiveTournamentId(resolvedActiveTournamentId, localId);
}

export function tournamentSharedKey(base: string, tournamentId = getActiveTournamentId()): string {
  return buildTournamentSharedKey(base, tournamentId);
}

export function tournamentLocalKey(base: string, tournamentId = getActiveTournamentId()): string {
  return buildTournamentLocalKey(base, tournamentId);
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
