export type PlayerHistoryResult = {
  pairA: number;
  pairB: number;
  scoreA: number;
  scoreB: number;
  tbA?: number;
  tbB?: number;
  status: string;
  date?: string;
};

export type PlayerHistoryFixture = {
  pairs?: Array<{
    id: number;
    a?: number;
    b?: number;
    playerIds?: number[];
    name?: string;
  }>;
};

export type PlayerHistoryArchive = {
  id?: string | number;
  name?: string;
  finalizedAt?: string;
  config?: { tournamentName?: string };
  phase?: string;
  champion?: { name?: string };
  results?: PlayerHistoryResult[];
  fixture?: PlayerHistoryFixture;
  knockout?: { rounds?: unknown[][] };
  [key: string]: unknown;
};

export type SupabaseArchiveRow = {
  state_key?: string;
  data?: PlayerHistoryArchive | null;
};

function archiveId(archive: PlayerHistoryArchive | null | undefined): string {
  return archive?.id === undefined || archive?.id === null ? "" : String(archive.id);
}

function isFinalizedArchive(archive: PlayerHistoryArchive | null | undefined): boolean {
  return String(archive?.phase || "").trim().toUpperCase() === "FINALIZADO" || Boolean(archive?.finalizedAt);
}

/**
 * Combina archivos locales y de Supabase sin duplicar torneos.
 * Supabase es la fuente preferente cuando existe el mismo ID.
 */
export function mergePlayerHistoryArchives(
  localArchives: PlayerHistoryArchive[],
  supabaseRows: SupabaseArchiveRow[],
): PlayerHistoryArchive[] {
  const merged = new Map<string, PlayerHistoryArchive>();

  for (const archive of localArchives) {
    const id = archiveId(archive);
    if (!id || !isFinalizedArchive(archive)) continue;
    const current = merged.get(id);
    if (!current || String(archive.finalizedAt || "") > String(current.finalizedAt || "")) {
      merged.set(id, archive);
    }
  }

  for (const row of supabaseRows) {
    const archive = row?.data;
    if (!archive) continue;
    const id = archiveId(archive);
    const stateKey = String(row?.state_key || "");
    const prefix = "pilot_tournament_archive_";
    if (!id || !isFinalizedArchive(archive)) continue;
    if (!stateKey.startsWith(prefix) || stateKey.slice(prefix.length) !== id) continue;
    // Supabase is the canonical source when the same finalized tournament exists locally.
    merged.set(id, archive);
  }

  return [...merged.values()].sort((a, b) =>
    String(a.finalizedAt || "").localeCompare(String(b.finalizedAt || "")),
  );
}

export function buildArchiveLookupIds(
  localRegistry: PlayerHistoryArchive[],
  cloudRegistry: PlayerHistoryArchive[],
  localArchives: PlayerHistoryArchive[],
): string[] {
  return [...new Set([
    ...localRegistry.map((item) => String(item?.id || "")).filter(Boolean),
    ...cloudRegistry.map((item) => String(item?.id || "")).filter(Boolean),
    ...localArchives.map((item) => String(item?.id || "")).filter(Boolean),
  ])];
}

export function parseArchiveList(raw: string | null): PlayerHistoryArchive[] {
  try {
    const value = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value.filter(Boolean) : [];
  } catch {
    return [];
  }
}
