export type TournamentResult = {
  id?: number | string;
  stage: number;
  pairA: number;
  pairB: number;
  scoreA: number;
  scoreB: number;
  tbA?: number;
  tbB?: number;
  status?: string;
  date?: string;
  tournamentId?: string;
};

export function tournamentResultPairKey(result: Pick<TournamentResult,"pairA"|"pairB">): string {
  return `${Math.min(Number(result.pairA),Number(result.pairB))}|${Math.max(Number(result.pairA),Number(result.pairB))}`;
}

export function tournamentResultKey(result: Pick<TournamentResult,"stage"|"pairA"|"pairB">): string {
  return `${Number(result.stage)||0}|${tournamentResultPairKey(result)}`;
}

export function mergeTournamentResults<T extends TournamentResult>(...sources: T[][]): T[] {
  const merged = new Map<string,T>();
  for (const source of sources) {
    for (const result of source || []) {
      if (!result || result.pairA == null || result.pairB == null) continue;
      merged.set(tournamentResultKey(result), result);
    }
  }
  return [...merged.values()];
}

export function replaceTournamentResult<T extends TournamentResult>(
  results: T[],
  next: T,
): T[] {
  return mergeTournamentResults(results.filter(result => tournamentResultKey(result) !== tournamentResultKey(next)), [next]);
}
