export type PlayerHistoryArchive = {
  id?: string | number;
  name?: string;
  finalizedAt?: string;
  config?: { tournamentName?: string };
  results?: any[];
  fixture?: any;
  [key: string]: any;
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
    if (id && isFinalizedArchive(archive)) merged.set(id, archive);
  }

  for (const row of supabaseRows) {
    const archive = row?.data;
    if (!archive) continue;
    const id = archiveId(archive);
    if (id && isFinalizedArchive(archive)) merged.set(id, archive);
  }

  return [...merged.values()].sort((a, b) =>
    String(a.finalizedAt || "").localeCompare(String(b.finalizedAt || "")),
  );
}

export function parseArchiveList(raw: string | null): PlayerHistoryArchive[] {
  try {
    const value = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value.filter(Boolean) : [];
  } catch {
    return [];
  }
}
