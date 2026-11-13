import { supabase } from "./supabase";
import { resolveManagedOrganizationContext } from "./organization-context";
import { buildTournamentLocalKey, buildTournamentSharedKey, chooseActiveTournamentId, resolveCloudActiveTournamentId } from "./tournament-state-guards";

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
  if (!supabase && localId) migrateLegacyLocalState(localId);
  return chooseActiveTournamentId(resolvedActiveTournamentId, localId, Boolean(supabase));
}

export function tournamentSharedKey(base: string, tournamentId = getActiveTournamentId()): string {
  return buildTournamentSharedKey(base, tournamentId);
}

export function tournamentLocalKey(base: string, tournamentId = getActiveTournamentId()): string {
  return buildTournamentLocalKey(base, tournamentId);
}

/**
 * The active tournament is now an organization-level shared-state record.
 * Do not migrate unscoped cloud rows: their tenant owner is unknowable.
 */
export async function resolveActiveTournamentId(): Promise<string> {
  const client = supabase;
  if (client) {
    try {
      const { organizationId } = await resolveManagedOrganizationContext();
      const { data, error } = await client
        .from("app_shared_state")
        .select("data")
        .eq("organization_id", organizationId)
        .eq("state_key", "active_tournament")
        .maybeSingle();
      const id = resolveCloudActiveTournamentId(data?.data, error);
      if (!id) {
        resolvedActiveTournamentId = "";
        if (typeof window !== "undefined") {
          try {
            localStorage.removeItem("argenpadel-pilot-config");
          } catch {
            // La ausencia de estado cloud bloquea cualquier fallback local.
          }
        }
        return "";
      }

      resolvedActiveTournamentId = id;
      if (typeof window !== "undefined") {
        try {
          const localConfig = JSON.parse(localStorage.getItem("argenpadel-pilot-config") || "{}");
          const localId = String(localConfig.id || localConfig.createdAt || "");
          if (localId === id) migrateLegacyLocalState(id);
          if (localId !== id && data?.data && typeof data.data === "object") {
            localStorage.setItem("argenpadel-pilot-config", JSON.stringify(data.data));
          }
        } catch {
          // La configuración compartida sigue siendo la única referencia activa.
        }
      }
      return id;
    } catch {
      // Auth/membership/query failure must not select a cached local tournament.
      resolvedActiveTournamentId = "";
      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem("argenpadel-pilot-config");
        } catch {
          // Keep the in-memory fail-closed state.
        }
      }
      return "";
    }
  }

  resolvedActiveTournamentId = getActiveTournamentId();
  return resolvedActiveTournamentId;
}
