export type RankingSnapshot = {
  rating: number;
  matches: number;
  recentResults: Array<"W" | "L">;
  avgOpponentRating: number;
  category: string;
};

export type CategoryAdvice = {
  action: "SUBIR" | "MANTENER" | "BAJAR";
  targetCategory: string;
  confidence: "ALTA" | "MEDIA" | "BAJA";
  reason: string;
};

const order = ["8va", "7ma", "6ta", "5ta", "4ta", "3ra", "2da", "1ra"];
const buffers: Record<string, number> = {
  "8va": 55,
  "7ma": 50,
  "6ta": 50,
  "5ta": 50,
  "4ta": 50,
  "3ra": 50,
  "2da": 50,
  "1ra": 0,
};

export function expectedWinProbability(playerRating: number, opponentRating: number) {
  return 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
}

export function calculateCategoryAdvice(snapshot: RankingSnapshot): CategoryAdvice {
  const idx = order.indexOf(snapshot.category);
  if (idx < 0) return { action: "MANTENER", targetCategory: snapshot.category, confidence: "BAJA", reason: "Categoría no reconocida." };

  const wins = snapshot.recentResults.filter((r) => r === "W").length;
  const losses = snapshot.recentResults.length - wins;
  const winRate = snapshot.recentResults.length ? wins / snapshot.recentResults.length : 0.5;
  const strengthGap = snapshot.rating - snapshot.avgOpponentRating;
  const mature = snapshot.matches >= 8;

  if (idx > 0 && mature && strengthGap >= 80 && winRate >= 0.72 && wins >= 4) {
    return {
      action: "SUBIR",
      targetCategory: order[idx - 1],
      confidence: snapshot.matches >= 15 ? "ALTA" : "MEDIA",
      reason: `Rinde por encima del nivel actual: +${Math.round(strengthGap)} PadelIQ sobre sus rivales y ${Math.round(winRate * 100)}% de victorias recientes.`,
    };
  }

  if (idx < order.length - 1 && mature && strengthGap <= -80 && winRate <= 0.28 && losses >= 4) {
    return {
      action: "BAJAR",
      targetCategory: order[idx + 1],
      confidence: snapshot.matches >= 15 ? "ALTA" : "MEDIA",
      reason: `Está compitiendo por debajo del nivel esperado: ${Math.round(strengthGap)} PadelIQ frente a sus rivales y ${Math.round(winRate * 100)}% de victorias recientes.`,
    };
  }

  const buffer = buffers[snapshot.category] ?? 50;
  return {
    action: "MANTENER",
    targetCategory: snapshot.category,
    confidence: mature ? "ALTA" : "MEDIA",
    reason: mature
      ? `Nivel equilibrado. Se mantiene dentro de una zona de competencia de ±${buffer} PadelIQ para evitar cambios bruscos.`
      : "Todavía necesita más partidos para que una sugerencia de categoría sea confiable.",
  };
}
