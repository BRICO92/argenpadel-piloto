import { expect, test } from "@playwright/test";

test("activar otro torneo restaura sus datos sin sobrescribir los del torneo anterior", async ({ page }) => {
  const tournamentA = {
    id: "e2e-torneo-a",
    name: "Americano E2E A",
    type: "AMERICANO",
    phase: "CLASIFICACION",
    createdAt: "2026-01-01",
    config: { id: "e2e-torneo-a", tournamentName: "Americano E2E A", type: "AMERICANO", createdAt: "2026-01-01" },
    snapshot: {
      pilot_fixture: { tournamentId: "e2e-torneo-a", pairs: [{ id: 1, name: "A1" }, { id: 2, name: "A2" }], rounds: [] },
      pilot_results: { tournamentId: "e2e-torneo-a", results: [{ id: 1, scoreA: 6, scoreB: 2 }] },
      pilot_schedule: { tournamentId: "e2e-torneo-a", matches: [{ id: 1, date: "2026-01-01", time: "10:00", court: 1 }] },
      pilot_tournament_state: { tournamentId: "e2e-torneo-a", phase: "CLASIFICACION", results: [{ id: 1, scoreA: 6, scoreB: 2 }] },
      pilot_knockout: { tournamentId: "e2e-torneo-a", rounds: [] },
      pilot_padeliq: { tournamentId: "e2e-torneo-a" }
    }
  };
  const tournamentB = {
    id: "e2e-torneo-b",
    name: "Americano E2E B",
    type: "AMERICANO",
    phase: "CONFIGURACION",
    createdAt: "2026-01-02",
    config: { id: "e2e-torneo-b", tournamentName: "Americano E2E B", type: "AMERICANO", createdAt: "2026-01-02" },
    snapshot: {
      pilot_fixture: { tournamentId: "e2e-torneo-b", pairs: [{ id: 11, name: "B1" }, { id: 12, name: "B2" }], rounds: [] },
      pilot_results: { tournamentId: "e2e-torneo-b", results: [] },
      pilot_schedule: { tournamentId: "e2e-torneo-b", matches: [] },
      pilot_tournament_state: { tournamentId: "e2e-torneo-b", phase: "CONFIGURACION", results: [] },
      pilot_knockout: { tournamentId: "e2e-torneo-b", rounds: [] },
      pilot_padeliq: { tournamentId: "e2e-torneo-b" }
    }
  };

  await page.addInitScript(({ tournamentA, tournamentB }) => {
    // addInitScript se ejecuta en cada navegación; sembrar solo en el primer documento
    // evita restaurar A artificialmente al redirigir después de activar B.
    if (sessionStorage.getItem("__e2e_tournaments_seeded") === "1") return;
    sessionStorage.setItem("__e2e_tournaments_seeded", "1");
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify(tournamentA.config));
    localStorage.setItem("argenpadel-tournament-registry", JSON.stringify([tournamentA, tournamentB]));
    localStorage.setItem("argenpadel-piloto-tournament-state-e2e-torneo-a", JSON.stringify(tournamentA.snapshot.pilot_tournament_state));
    localStorage.setItem("argenpadel-piloto-results-e2e-torneo-a", JSON.stringify(tournamentA.snapshot.pilot_results));
  }, { tournamentA, tournamentB });

  await page.goto("/administracion/torneos");
  const card = page.locator("article").filter({ hasText: "Americano E2E B" });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Activar torneo" }).click();
  await expect(page).toHaveURL(/\/administracion$/);

  const persisted = await page.evaluate(() => ({
    config: JSON.parse(localStorage.getItem("argenpadel-pilot-config") || "{}"),
    tournamentB: JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-e2e-torneo-b") || "null"),
    resultsA: JSON.parse(localStorage.getItem("argenpadel-piloto-results-e2e-torneo-a") || "null"),
    registry: JSON.parse(localStorage.getItem("argenpadel-tournament-registry") || "[]")
  }));

  expect(persisted.config.id).toBe("e2e-torneo-b");
  expect(persisted.tournamentB.tournamentId).toBe("e2e-torneo-b");
  expect(persisted.tournamentB.phase).toBe("CONFIGURACION");
  expect(persisted.resultsA.results[0].scoreA).toBe(6);
  expect(persisted.registry.find((item: { id: string }) => item.id === "e2e-torneo-a")?.snapshot.pilot_tournament_state.phase).toBe("CLASIFICACION");
});

test("rechaza activar un torneo cuyo snapshot contiene estado de otro ID", async ({ page }) => {
  await page.addInitScript(() => {
    const a = { id: "e2e-owner-a", tournamentName: "Torneo A", type: "AMERICANO", createdAt: "2026-02-01" };
    const b = { id: "e2e-owner-b", tournamentName: "Torneo B", type: "AMERICANO", createdAt: "2026-02-02" };
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify(a));
    localStorage.setItem("argenpadel-tournament-registry", JSON.stringify([
      { id: a.id, name: "Torneo A", type: "AMERICANO", config: a, phase: "CLASIFICACION", snapshot: {} },
      { id: b.id, name: "Torneo B", type: "AMERICANO", config: b, phase: "CONFIGURACION", snapshot: {
        pilot_tournament_state: { tournamentId: a.id, phase: "CLASIFICACION", results: [{ id: 1 }] }
      } }
    ]));
  });

  page.once("dialog", dialog => dialog.accept());
  await page.goto("/administracion/torneos");
  const card = page.locator("article").filter({ hasText: "Torneo B" });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Activar torneo" }).click();
  await expect(page).toHaveURL(/\/administracion\/torneos$/);
  const activeId = await page.evaluate(() => JSON.parse(localStorage.getItem("argenpadel-pilot-config") || "{}").id);
  expect(activeId).toBe("e2e-owner-a");
});


test("PadelIQ ignora resultados pertenecientes a otro torneo", async ({ page }) => {
  await page.addInitScript(() => {
    const active = "e2e-padeliq-active";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id: active, createdAt: active, tournamentName: "Activo", type: "AMERICANO",
      pairCount: 4, courts: 2, courtNames: ["Cancha Uno", "Cancha Dos"]
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${active}`, JSON.stringify({
      tournamentId: active,
      pairs: [{ id: 1, name: "Activa Uno" }, { id: 2, name: "Activa Dos" }]
    }));
    localStorage.setItem(`argenpadel-piloto-results-${active}`, JSON.stringify([
      { id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 4, status: "FINALIZADO", date: "2026-09-30", tournamentId: active },
      { id: 2, stage: 1, pairA: 1, pairB: 2, scoreA: 0, scoreB: 6, status: "FINALIZADO", date: "2026-09-29", tournamentId: "otro-torneo" }
    ]));
  });
  await page.goto("/cuadro");
  const panel = page.getByRole("region", { name: "PadelIQ" });
  await expect(panel).toContainText("Activa Uno");
  await expect(panel).toContainText("1 partidos · 1 victorias · 0 derrotas");
  await expect(panel).not.toContainText("0 partidos · 0 victorias · 1 derrotas");
});


test("PadelIQ queda persistido dentro del estado del torneo activo", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-padeliq-persist";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Persistencia IQ", type: "AMERICANO",
      pairCount: 4, courts: 2, courtNames: ["Cancha Uno", "Cancha Dos"]
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id,
       pairs: [{ id: 1, a: 101, b: 102, name: "Persistida Uno" }, { id: 2, a: 201, b: 202, name: "Persistida Dos" }, { id: 3, a: 301, b: 302, name: "Persistida Tres" }, { id: 4, a: 401, b: 402, name: "Persistida Cuatro" }],
      rounds: [{ round: 1, a: 1, b: 2 }, { round: 1, a: 3, b: 4 }]
    }));
    localStorage.setItem(`argenpadel-piloto-results-${id}`, JSON.stringify([
      { id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 4, status: "FINALIZADO", date: "2026-09-30", tournamentId: id },
      { id: 2, stage: 1, pairA: 3, pairB: 4, scoreA: 6, scoreB: 4, status: "FINALIZADO", date: "2026-09-30", tournamentId: id }
    ]));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify({
      tournamentId: id, phase: "CUADRO", fixture: {
        tournamentId: id,
        pairs: [{ id: 1, name: "Persistida Uno" }, { id: 2, name: "Persistida Dos" }, { id: 3, name: "Persistida Tres" }, { id: 4, name: "Persistida Cuatro" }],
        rounds: []
      },
      results: []
    }));
  });

  await page.goto("/cuadro");
  await expect(page.getByRole("region", { name: "PadelIQ" })).toContainText("Persistida Uno");
  await page.waitForTimeout(300);

  const state = await page.evaluate((id) => JSON.parse(
    localStorage.getItem(`argenpadel-piloto-tournament-state-${id}`) || "{}"
  ), "e2e-padeliq-persist");

  expect(state.tournamentId).toBe("e2e-padeliq-persist");
  expect(state.padelIQ["1"].matches).toBe(1);
  expect(state.padelIQ["1"].wins).toBe(1);
  expect(state.padelIQ["1"].rating).toBeGreaterThan(1500);
  expect(state.padelIQ["2"].losses).toBe(1);
  expect(state.padelIQIndividual["101"].matches).toBe(1);
  expect(state.padelIQIndividual["101"].wins).toBe(1);
  expect(state.padelIQIndividual["101"].rating).toBe(1518);
  expect(state.padelIQIndividual["201"].losses).toBe(1);
  expect(state.padelIQIndividual["201"].rating).toBe(1482);
});

test("PadelIQ individual reparte el resultado de la pareja a sus dos jugadores", async ({ page }) => {
  await page.addInitScript(() => {
    const tournamentId = "e2e-padeliq-individual";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id: tournamentId, createdAt: tournamentId, tournamentName: "IQ Individual", type: "AMERICANO"
    }));
    localStorage.setItem("argenpadel-piloto-players", JSON.stringify([
      { id: 101, name: "Jugador A", level: "6ta" },
      { id: 102, name: "Jugador B", level: "6ta" },
      { id: 201, name: "Jugador C", level: "6ta" },
      { id: 202, name: "Jugador D", level: "6ta" }
    ]));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${tournamentId}`, JSON.stringify({
      tournamentId,
      phase: "CUADRO",
      fixture: {
        tournamentId,
        pairs: [
          { id: 1, a: 101, b: 102, name: "Jugador A / Jugador B" },
          { id: 2, a: 201, b: 202, name: "Jugador C / Jugador D" }
        ],
        rounds: []
      },
      results: [
        { id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 4, status: "FINALIZADO", date: "2026-09-30" }
      ]
    }));
  });

  await page.goto("/jugadores");
  await page.getByRole("button", { name: "Ranking de jugadores" }).click();
  await expect(page.getByText("Jugador A", { exact: true })).toBeVisible();
  await expect(page.getByText("Jugador B", { exact: true })).toBeVisible();
  await expect(page.locator('[data-testid="individual-padeliq-row"]')).toHaveCount(4);
  await expect(page.locator('[data-testid="individual-padeliq-row"]').filter({ hasText: "Jugador A" })).toContainText("1518");
  await expect(page.locator('[data-testid="individual-padeliq-row"]').filter({ hasText: "Jugador B" })).toContainText("1518");
  await expect(page.locator('[data-testid="individual-padeliq-row"]').filter({ hasText: "Jugador C" })).toContainText("1482");
  await expect(page.locator('[data-testid="individual-padeliq-row"]').filter({ hasText: "Jugador D" })).toContainText("1482");
});

test("la ficha individual muestra el PadelIQ y evolución del jugador, no el de la dupla", async ({ page }) => {
  await page.addInitScript(() => {
    const tournamentId = "e2e-padeliq-profile";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id: tournamentId, createdAt: tournamentId, tournamentName: "IQ Profile", type: "AMERICANO"
    }));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${tournamentId}`, JSON.stringify({
      tournamentId,
      phase: "CUADRO",
      tournament: { category: "6ta" },
      fixture: {
        tournamentId,
        pairs: [
          { id: 1, a: 101, b: 102, name: "Jugador A / Jugador B" },
          { id: 2, a: 201, b: 202, name: "Jugador C / Jugador D" }
        ],
        rounds: []
      },
      results: [
        { id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 4, status: "FINALIZADO", date: "2026-09-30" }
      ]
    }));
  });

  await page.goto("/jugadores/1-0");
  await expect(page.getByText("Jugador A", { exact: true })).toBeVisible();
  await expect(page.getByText("PADELIQ 1518", { exact: true })).toBeVisible();
  await expect(page.getByText("cambio PadelIQ individual", { exact: true })).toBeVisible();
  await expect(page.getByText("1518", { exact: true })).toBeVisible();
});

// Protege la ficha individual contra regresiones de Next y de estructura de estadísticas.
test("la ficha identifica el ranking PadelIQ como ranking individual", async ({ page }) => {
  await page.addInitScript(() => {
    const tournamentId = "e2e-padeliq-rank-label";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id: tournamentId, createdAt: tournamentId, tournamentName: "IQ Rank", type: "AMERICANO"
    }));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${tournamentId}`, JSON.stringify({
      tournamentId,
      phase: "CUADRO",
      tournament: { category: "6ta" },
      fixture: { tournamentId, pairs: [
        { id: 1, a: 101, b: 102, name: "Jugador A / Jugador B" },
        { id: 2, a: 201, b: 202, name: "Jugador C / Jugador D" }
      ], rounds: [] },
      results: [
        { id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 4, status: "FINALIZADO", date: "2026-09-30" }
      ]
    }));
  });
  await page.goto("/jugadores/1-0");
  await expect(page.getByText("PADELIQ RANKING #1", { exact: true })).toBeVisible();
  const playerStats = page.locator("section#resumen");
  await expect(playerStats).toContainText("1");
  await expect(playerStats).toContainText("1");
  await expect(playerStats).toContainText("0");
  await expect(playerStats).toContainText("+2");
});


test("la ficha prioriza el PadelIQ individual persistido del estado canónico", async ({ page }) => {
  await page.addInitScript(() => {
    const tournamentId = "e2e-padeliq-profile-persisted";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({ id: tournamentId, createdAt: tournamentId, tournamentName: "IQ Persistido", type: "AMERICANO" }));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${tournamentId}`, JSON.stringify({
      tournamentId,
      phase: "CUADRO",
      tournament: { category: "6ta" },
      fixture: { tournamentId, pairs: [
        { id: 1, a: 101, b: 102, name: "Jugador A / Jugador B" },
        { id: 2, a: 201, b: 202, name: "Jugador C / Jugador D" }
      ], rounds: [] },
      results: [{ id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 4, status: "FINALIZADO", date: "2026-09-30" }],
      padelIQIndividual: {
        "101": { id: 101, rating: 1600, matches: 7, wins: 5, losses: 2, gf: 42, gc: 30, history: ["W"], lastChange: 12, evolution: [] },
        "102": { id: 102, rating: 1590, matches: 6, wins: 4, losses: 2, gf: 36, gc: 28, history: ["W"], lastChange: 8, evolution: [] },
        "201": { id: 201, rating: 1400, matches: 7, wins: 2, losses: 5, gf: 30, gc: 42, history: ["L"], lastChange: -12, evolution: [] },
        "202": { id: 202, rating: 1410, matches: 6, wins: 2, losses: 4, gf: 28, gc: 36, history: ["L"], lastChange: -8, evolution: [] }
      }
    }));
  });
  await page.goto("/jugadores/1-0");
  await expect(page.getByText("PADELIQ 1600", { exact: true })).toBeVisible();
  const stats = page.locator("section#resumen");
  await expect(stats).toContainText("7");
  await expect(stats).toContainText("5");
  await expect(stats).toContainText("2");
  await expect(stats).toContainText("+12");
});


test("la ficha interpreta correctamente un 6-6 definido por tie-break", async ({ page }) => {
  await page.addInitScript(() => {
    const tournamentId = "e2e-padeliq-profile-tiebreak";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({ id: tournamentId, createdAt: tournamentId, tournamentName: "IQ Tie Break", type: "AMERICANO" }));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${tournamentId}`, JSON.stringify({
      tournamentId, phase: "CUADRO", tournament: { category: "6ta" },
      fixture: { tournamentId, pairs: [
        { id: 1, a: 101, b: 102, name: "Jugador A / Jugador B" },
        { id: 2, a: 201, b: 202, name: "Jugador C / Jugador D" }
      ], rounds: [] },
      results: [{ id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 6, tbA: 10, tbB: 8, status: "FINALIZADO", date: "2026-09-30" }]
    }));
  });
  await page.goto("/jugadores/1-0");
  await expect(page.getByText("Victoria", { exact: true }).last()).toBeVisible();
});


test("la ficha individual incorpora torneos finalizados sin reemplazar el PadelIQ del torneo activo", async ({ page }) => {
  await page.addInitScript(() => {
    const tournamentId = "e2e-player-history-active";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id: tournamentId, createdAt: tournamentId, tournamentName: "Torneo Actual", type: "AMERICANO"
    }));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${tournamentId}`, JSON.stringify({
      tournamentId, phase: "CUADRO", tournament: { category: "6ta" },
      fixture: { tournamentId, pairs: [
        { id: 1, a: 101, b: 102, name: "Jugador A / Jugador B" },
        { id: 2, a: 201, b: 202, name: "Jugador C / Jugador D" }
      ], rounds: [] },
      results: [{ id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 4, status: "FINALIZADO", date: "2026-09-30" }]
    }));
    localStorage.setItem("argenpadel-piloto-tournament-history", JSON.stringify([
      { id: "hist-1", name: "Americano 6ta · Agosto", finalizedAt: "2026-08-20T18:00:00Z", fixture: { pairs: [
        { id: 1, a: 101, b: 102, name: "Jugador A / Jugador B" },
        { id: 2, a: 201, b: 202, name: "Jugador C / Jugador D" }
      ] }, results: [{ id: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 3, status: "FINALIZADO", date: "2026-08-20" }] },
      { id: "hist-2", name: "Americano 6ta · Septiembre", finalizedAt: "2026-09-10T18:00:00Z", fixture: { pairs: [
        { id: 1, a: 101, b: 102, name: "Jugador A / Jugador B" },
        { id: 2, a: 201, b: 202, name: "Jugador C / Jugador D" }
      ] }, results: [{ id: 1, pairA: 1, pairB: 2, scoreA: 4, scoreB: 6, status: "FINALIZADO", date: "2026-09-10" }] }
    ]));
  });

  await page.goto("/jugadores/1-0");
  await expect(page.getByText("Jugador A", { exact: true })).toBeVisible();
  await expect(page.getByText("PADELIQ 1518", { exact: true })).toBeVisible();
  await expect(page.getByText("Americano 6ta · Agosto", { exact: true })).toBeVisible();
  await expect(page.getByText("Americano 6ta · Septiembre", { exact: true })).toBeVisible();
  await expect(page.locator("#torneos")).toContainText("1 victorias · 0 derrotas");
  await expect(page.locator("#torneos")).toContainText("1 victorias · 1 derrotas");
  await expect(page.locator('svg[aria-label="Evolución PadelIQ"] circle')).toHaveCount(4);
});

test("Stage 3: corregir un resultado no duplica el partido en el estado persistido", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-result-correction";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Corrección de resultado", type: "AMERICANO"
    }));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify({
      tournamentId: id,
      phase: "CLASIFICACION",
      fixture: {
        tournamentId: id,
        duration: "20",
        pairs: [
          { id: 1, name: "Pareja A" },
          { id: 2, name: "Pareja B" }
        ],
        rounds: [{ round: 1, a: 1, b: 2 }]
      },
      results: [{
        id: 1, stage: 1, pairA: 1, pairB: 2,
        scoreA: 6, scoreB: 2, status: "FINALIZADO"
      }]
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id,
      duration: "20",
      pairs: [{ id: 1, name: "Pareja A" }, { id: 2, name: "Pareja B" }],
      rounds: [{ round: 1, a: 1, b: 2 }]
    }));
    localStorage.setItem(`argenpadel-piloto-results-${id}`, JSON.stringify([{
      id: 1, stage: 1, pairA: 1, pairB: 2,
      scoreA: 6, scoreB: 2, status: "FINALIZADO"
    }]));
  });

  await page.goto("/etapa-clasificacion");
  const duel = page.getByRole("button", { name: /PARTIDO 01/ });
  await expect(duel).toContainText("FINALIZADO");
  await duel.click();

  await page.getByRole("spinbutton", { name: "Games pareja A" }).fill("4");
  await page.getByRole("spinbutton", { name: "Games pareja B" }).fill("6");
  await page.getByRole("button", { name: "GUARDAR CORRECCIÓN" }).click();
  await page.waitForTimeout(250);

  const persisted = await page.evaluate((tournamentId) => JSON.parse(
    localStorage.getItem(`argenpadel-piloto-results-${tournamentId}`) || "[]"
  ), "e2e-result-correction");

  expect(persisted).toHaveLength(1);
  expect(persisted[0].pairA).toBe(1);
  expect(persisted[0].pairB).toBe(2);
  expect(persisted[0].scoreA).toBe(4);
  expect(persisted[0].scoreB).toBe(6);
});


test("Stage 3: corregir una semifinal invalida el avance y resultado de la ronda siguiente", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-bracket-correction";
    const players = [
      { id: 1, name: "Pareja 1", level: "6ta", rating: 1540, wins: 0, points: 0 },
      { id: 2, name: "Pareja 2", level: "6ta", rating: 1530, wins: 0, points: 0 },
      { id: 3, name: "Pareja 3", level: "6ta", rating: 1520, wins: 0, points: 0 },
      { id: 4, name: "Pareja 4", level: "6ta", rating: 1510, wins: 0, points: 0 }
    ];
    const rounds = [
      [
        { a: players[0], b: players[3], scoreA: 6, scoreB: 2, tbA: 0, tbB: 0, winner: 1, label: "Cruce 1" },
        { a: players[1], b: players[2], scoreA: 6, scoreB: 4, tbA: 0, tbB: 0, winner: 2, label: "Cruce 2" }
      ],
      [
        { a: players[0], b: players[1], scoreA: 6, scoreB: 3, tbA: 0, tbB: 0, winner: 1, label: "Cruce 1" }
      ]
    ];
    const state = {
      tournamentId: id,
      phase: "CUADRO",
      fixture: {
        tournamentId: id,
        pairs: players.map(p => ({ id: p.id, name: p.name })),
        rounds: [{ round: 1, a: 1, b: 2 }, { round: 1, a: 3, b: 4 }]
      },
      results: [
        { id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 4, status: "FINALIZADO" },
        { id: 2, stage: 1, pairA: 3, pairB: 4, scoreA: 6, scoreB: 4, status: "FINALIZADO" }
      ],
      knockout: {
        rounds,
        scores: { "0-0": [6, 2], "0-1": [6, 3], "1-0": [6, 3] },
        tiebreaks: {},
        saved: { "0-0": 1, "0-1": 2, "1-0": 1 },
        closed: false,
        champion: players[0]
      }
    };
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Corrección de cuadro", type: "AMERICANO"
    }));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify(state));
    localStorage.setItem(`argenpadel-piloto-knockout-${id}`, JSON.stringify(state.knockout));
  });

  await page.goto("/cuadro");
  await expect(page.getByText("Pareja 1", { exact: true }).first()).toBeVisible();
  const semifinal = page.locator('[id="match-0-0"]');
  await semifinal.getByRole("button", { name: /Corregir marcador/ }).click();
  await semifinal.getByRole("button", { name: /corregir/ }).first().click();
  await semifinal.getByRole("button", { name: /corregir/ }).first().click();
  await semifinal.getByRole("button", { name: /game/ }).nth(1).click();
  await semifinal.getByRole("button", { name: /game/ }).nth(1).click();
  await semifinal.getByRole("button", { name: /game/ }).nth(1).click();
  await semifinal.getByRole("button", { name: /game/ }).nth(1).click();
  await semifinal.getByRole("button", { name: /Guardar corrección/ }).click();

  const final = page.locator('[id="match-1-0"]');
  await expect(final).toContainText("Pareja 4");
  await expect(final).not.toContainText("Pareja 1");
  await expect(final).toContainText("PENDIENTE");
  await expect(final).toContainText("0");

  const persisted = await page.evaluate((tournamentId) => JSON.parse(
    localStorage.getItem(`argenpadel-piloto-tournament-state-${tournamentId}`) || "{}"
  ), "e2e-bracket-correction");
  expect(persisted.knockout.rounds[0][0].winner).toBe(4);
  expect(persisted.knockout.rounds[1][0].a.id).toBe(4);
  expect(persisted.knockout.rounds[1][0].winner).toBe(null);
  expect(persisted.knockout.saved["1-0"]).toBeUndefined();
});
