import { buildIndividualPadelIQState, type PadelIQState } from "./padeliq-engine";

export type PlayerHistoryTournament = {
  id: string;
  name: string;
  finalizedAt?: string;
  rating: number;
  matches: number;
  wins: number;
  losses: number;
  gf: number;
  gc: number;
  change: number;
};

export type PlayerHistory = {
  playerId: number;
  rating: number;
  matches: number;
  wins: number;
  losses: number;
  gf: number;
  gc: number;
  evolution: PadelIQState[string]["evolution"];
  tournaments: PlayerHistoryTournament[];
};

type Archive = {
  id?: string | number;
  name?: string;
  finalizedAt?: string;
  config?: { tournamentName?: string };
  results?: Array<{
    pairA: number;
    pairB: number;
    scoreA: number;
    scoreB: number;
    tbA?: number;
    tbB?: number;
    status: string;
    date?: string;
  }>;
  fixture?: {
    pairs?: Array<{ id: number; a?: number; b?: number; playerIds?: number[]; name?: string }>;
  };
};

const emptyPlayer = (id: number) => ({
  id,
  rating: 1500,
  matches: 0,
  wins: 0,
  losses: 0,
  gf: 0,
  gc: 0,
  history: [] as Array<"W" | "L">,
  lastChange: 0,
  evolution: [] as PadelIQState[string]["evolution"],
});

export function buildPlayerHistory(playerId: number, archives: Archive[]): PlayerHistory {
  const ordered = [...archives]
    .filter((archive) => archive?.id !== undefined && archive?.id !== null)
    .sort((a, b) => String(a.finalizedAt || "").localeCompare(String(b.finalizedAt || "")));

  const state: PadelIQState = {};
  const tournaments: PlayerHistoryTournament[] = [];
  let evolutionMatch = 0;

  for (const archive of ordered) {
    const pairs = (archive.fixture?.pairs || []).map((pair) => ({
      id: Number(pair.id),
      playerIds: Array.isArray(pair.playerIds)
        ? pair.playerIds.map(Number).filter(Number.isFinite)
        : [Number(pair.a), Number(pair.b)].filter(Number.isFinite),
    }));

    if (!pairs.some((pair) => pair.playerIds.includes(playerId))) continue;

    const players = [...new Set(pairs.flatMap((pair) => pair.playerIds))];
    const previous = Object.keys(state).length ? state : {};
    const tournamentState = buildIndividualPadelIQState(
      players,
      pairs,
      archive.results || [],
      previous,
    );
    const current = tournamentState[String(playerId)];
    if (!current) continue;

    const old = state[String(playerId)] || emptyPlayer(playerId);
    const previousRating = old.rating;
    const previousEvolutionLength = old.evolution.length;

    for (const id of players) {
      const next = tournamentState[String(id)];
      if (!next) continue;
      const prior = state[String(id)] || emptyPlayer(id);
      state[String(id)] = {
        ...next,
        matches: prior.matches + next.matches,
        wins: prior.wins + next.wins,
        losses: prior.losses + next.losses,
        gf: prior.gf + next.gf,
        gc: prior.gc + next.gc,
        history: [...prior.history, ...next.history],
        evolution: [
          ...prior.evolution,
          ...next.evolution.map((entry) => ({
            ...entry,
            match: ++evolutionMatch,
          })),
        ],
      };
    }

    const updated = state[String(playerId)];
    tournaments.push({
      id: String(archive.id),
      name: archive.name || archive.config?.tournamentName || "Torneo",
      finalizedAt: archive.finalizedAt,
      rating: updated.rating,
      matches: updated.matches,
      wins: updated.wins,
      losses: updated.losses,
      gf: updated.gf,
      gc: updated.gc,
      change: updated.rating - previousRating,
    });

    // Keep the evolution sequence monotonic across competitions.
    if (updated.evolution.length === previousEvolutionLength) evolutionMatch++;
  }

  const final = state[String(playerId)] || emptyPlayer(playerId);
  return {
    playerId,
    rating: final.rating,
    matches: final.matches,
    wins: final.wins,
    losses: final.losses,
    gf: final.gf,
    gc: final.gc,
    evolution: final.evolution,
    tournaments,
  };
}
