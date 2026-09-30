import { expect, test } from "@playwright/test";

test("crear un torneo Americano persiste la configuración y abre participantes", async ({ page }) => {
  page.on("dialog", dialog => dialog.accept());
  await page.goto("/nuevo-torneo");

  await page.getByPlaceholder("Nombre del torneo").fill("Americano E2E · Jornada");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(/\/vinculacion$/);

  const persisted = await page.evaluate(() => ({
    config: JSON.parse(localStorage.getItem("argenpadel-pilot-config") || "null"),
    registry: JSON.parse(localStorage.getItem("argenpadel-tournament-registry") || "[]")
  }));

  expect(persisted.config).not.toBeNull();
  expect(persisted.config.id).toBeTruthy();
  expect(persisted.config.tournamentName).toBe("Americano E2E · Jornada");
  expect(persisted.config.type).toBe("AMERICANO");
  expect(persisted.config.pairCount).toBe(4);
  expect(persisted.config.courts).toBe(4);
  expect(persisted.registry.some((item: { id: string }) => item.id === persisted.config.id)).toBe(true);
});


test("generar fixture Americano crea todos los cruces y persiste el estado por torneo", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-fixture-americano";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "Fixture E2E",
      type: "AMERICANO",
      pairCount: 4,
      americanoDuration: "20",
      courts: 4,
      courtNames: ["Cancha 1", "Cancha 2", "Cancha 3", "Cancha 4"]
    }));
    localStorage.setItem(`argenpadel-piloto-pairs-${id}`, JSON.stringify({
      pairs: [[1, 2], [3, 4], [5, 6], [7, 8]],
      paid: [1, 2, 3, 4, 5, 6, 7, 8],
      pairColors: {}
    }));
    localStorage.setItem("argenpadel-piloto-players", JSON.stringify([
      { id: 1, name: "Jugador 1" }, { id: 2, name: "Jugador 2" },
      { id: 3, name: "Jugador 3" }, { id: 4, name: "Jugador 4" },
      { id: 5, name: "Jugador 5" }, { id: 6, name: "Jugador 6" },
      { id: 7, name: "Jugador 7" }, { id: 8, name: "Jugador 8" }
    ]));
  });

  await page.goto("/americano");
  await expect(page.getByRole("button", { name: /Generar fixture y empezar/ })).toBeEnabled();
  await page.getByRole("button", { name: /Generar fixture y empezar/ }).click();
  await expect(page).toHaveURL(/\/etapa-clasificacion$/);

  const persisted = await page.evaluate(() => ({
    fixture: JSON.parse(localStorage.getItem("argenpadel-piloto-fixture-e2e-fixture-americano") || "null"),
    state: JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-e2e-fixture-americano") || "null")
  }));

  expect(persisted.fixture).not.toBeNull();
  expect(persisted.fixture.rounds).toHaveLength(6);
  expect(persisted.fixture.pairs).toHaveLength(4);
  expect(persisted.state.tournamentId).toBe("e2e-fixture-americano");
  expect(persisted.state.phase).toBe("CLASIFICACION");
});


test("inscribir jugadores y formar pareja conserva datos bajo el torneo activo", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-pair-registration";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Parejas E2E", type: "AMERICANO",
      pairCount: 4, courts: 4
    }));
    localStorage.setItem("argenpadel-piloto-players", JSON.stringify([
      { id: 101, name: "E2E Jugador Uno", level: "6ta", hand: "Derecha", age: 0, phone: "", email: "", instagram: "", facebook: "" },
      { id: 102, name: "E2E Jugador Dos", level: "6ta", hand: "Izquierda", age: 0, phone: "", email: "", instagram: "", facebook: "" }
    ]));
    // Simula colores residuales del torneo anterior: no deben heredarse.
    localStorage.setItem("argenpadel-piloto-pair-colors", JSON.stringify({ 1: { local: "ROJO", visitante: "AZUL" } }));
  });

  await page.goto("/vinculacion");
  await expect(page.getByText("E2E Jugador Uno")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar inscripción de E2E Jugador Uno" }).click();
  await page.getByRole("button", { name: "Confirmar inscripción de E2E Jugador Dos" }).click();
  await page.getByRole("button", { name: /E2E Jugador Uno/ }).first().click();
  await page.getByRole("button", { name: /E2E Jugador Dos/ }).first().click();
  await page.getByRole("button", { name: "Formar pareja" }).click();

  await expect(page.locator("b").filter({ hasText: /^1\/4$/ }).first()).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("argenpadel-piloto-pairs-e2e-pair-registration") || "null"));
  expect(saved.pairs).toEqual([[101, 102]]);
  expect(saved.paid).toEqual(expect.arrayContaining([101, 102]));
  expect(saved.pairColors).toEqual({});
});


test("programar partido guarda fecha, hora y cancha por torneo", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-manual-schedule";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Agenda E2E", type: "AMERICANO",
      pairCount: 4, courts: 4, courtNames: ["Cancha Azul", "Cancha Roja", "Cancha Verde", "Cancha 4"], americanoDuration: "20"
    }));
    localStorage.setItem("argenpadel-piloto-fixture-" + id, JSON.stringify({
      tournamentId: id, duration: "20",
      pairs: [{ id: 1, name: "Pareja Uno" }, { id: 2, name: "Pareja Dos" }],
      rounds: [{ round: 1, a: 1, b: 2 }]
    }));
  });
  await page.goto("/mesa");
  const match = page.locator("#programar-1");
  await expect(match).toBeVisible();
  await match.locator('input[type="date"]').fill("2026-10-05");
  await match.locator('input[type="time"]').fill("18:30");
  await match.locator("select").selectOption("2");
  await expect.poll(() => page.evaluate(() => {
    const rows = JSON.parse(localStorage.getItem("argenpadel-piloto-schedule-e2e-manual-schedule") || "[]");
    return rows[0] ? [rows[0].date, rows[0].time, rows[0].court] : null;
  })).toEqual(["2026-10-05", "18:30", 2]);
});


test("cambiar de torneo restaura sus datos sin sobrescribir los del torneo anterior", async ({ page }) => {
  page.on("dialog", dialog => dialog.accept());
  await page.addInitScript(() => {
    // No volver a sembrar el torneo A después de la navegación que activa B.
    if (sessionStorage.getItem("__e2e_switch_seeded") === "1") return;
    sessionStorage.setItem("__e2e_switch_seeded", "1");
    const firstId = "e2e-switch-first";
    const secondId = "e2e-switch-second";
    const firstFixture = { tournamentId: firstId, rounds: [{ round: 1, a: 1, b: 2 }] };
    const secondFixture = { tournamentId: secondId, rounds: [{ round: 1, a: 3, b: 4 }] };
    const firstState = { tournamentId: firstId, phase: "CLASIFICACION", results: [{ matchId: 1, winner: 1 }] };
    const secondState = { tournamentId: secondId, phase: "CLASIFICACION", results: [{ matchId: 2, winner: 4 }] };
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id: firstId, createdAt: firstId, tournamentName: "Torneo Uno", type: "AMERICANO", pairCount: 4, courts: 2
    }));
    localStorage.setItem("argenpadel-piloto-fixture-" + firstId, JSON.stringify(firstFixture));
    localStorage.setItem("argenpadel-piloto-tournament-state-" + firstId, JSON.stringify(firstState));
    localStorage.setItem("argenpadel-tournament-registry", JSON.stringify([
      { id: firstId, name: "Torneo Uno", type: "AMERICANO", phase: "CLASIFICACION", config: { id: firstId, createdAt: firstId, tournamentName: "Torneo Uno", type: "AMERICANO" }, snapshot: { pilot_fixture: firstFixture, pilot_tournament_state: firstState, pilot_knockout: { tournamentId: firstId, marker: "preserve-me" } } },
      { id: secondId, name: "Torneo Dos", type: "AMERICANO", phase: "CLASIFICACION", config: { id: secondId, createdAt: secondId, tournamentName: "Torneo Dos", type: "AMERICANO", pairCount: 4, courts: 2 }, snapshot: { pilot_fixture: secondFixture, pilot_tournament_state: secondState } }
    ]));
  });

  await page.goto("/administracion/torneos");
  const secondCard = page.locator("article").filter({ hasText: "Torneo Dos" });
  await expect(secondCard).toBeVisible();
  await secondCard.getByRole("button", { name: "Activar torneo" }).click();
  await expect(page).toHaveURL(/\/administracion$/);

  const saved = await page.evaluate(() => ({
    config: JSON.parse(localStorage.getItem("argenpadel-pilot-config") || "null"),
    firstFixture: JSON.parse(localStorage.getItem("argenpadel-piloto-fixture-e2e-switch-first") || "null"),
    firstState: JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-e2e-switch-first") || "null"),
    secondFixture: JSON.parse(localStorage.getItem("argenpadel-piloto-fixture-e2e-switch-second") || "null"),
    secondState: JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-e2e-switch-second") || "null")
  }));
  expect(saved.config.id).toBe("e2e-switch-second");
  expect(saved.firstFixture.tournamentId).toBe("e2e-switch-first");
  expect(saved.firstState.results[0].winner).toBe(1);
  const registry = await page.evaluate(() => JSON.parse(localStorage.getItem("argenpadel-tournament-registry") || "[]"));
  expect(registry.find((item: { id: string }) => item.id === "e2e-switch-first")?.snapshot.pilot_knockout.marker).toBe("preserve-me");
  expect(saved.secondFixture.tournamentId).toBe("e2e-switch-second");
  expect(saved.secondState.results[0].winner).toBe(4);
});


test("migra el estado local legado al ID del torneo activo sin borrar el respaldo", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-legacy-migration";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({ id, createdAt: id, type: "AMERICANO" }));
    localStorage.setItem("argenpadel-piloto-fixture", JSON.stringify({
      pairs: [{ id: 1, name: "Pareja Uno" }, { id: 2, name: "Pareja Dos" }],
      rounds: [{ round: 1, a: 1, b: 2 }]
    }));
    localStorage.setItem("argenpadel-piloto-tournament-state", JSON.stringify({
      tournamentId: id, phase: "CLASIFICACION", results: []
    }));
  });

  await page.goto("/cuadro");
  await expect.poll(() => page.evaluate(() => ({
    fixture: JSON.parse(localStorage.getItem("argenpadel-piloto-fixture-e2e-legacy-migration") || "null"),
    state: JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-e2e-legacy-migration") || "null"),
    legacyFixture: localStorage.getItem("argenpadel-piloto-fixture")
  }))).toEqual({
    fixture: { pairs: [{ id: 1, name: "Pareja Uno" }, { id: 2, name: "Pareja Dos" }], rounds: [{ round: 1, a: 1, b: 2 }] },
    state: { tournamentId: "e2e-legacy-migration", phase: "CLASIFICACION", results: [] },
    legacyFixture: JSON.stringify({ pairs: [{ id: 1, name: "Pareja Uno" }, { id: 2, name: "Pareja Dos" }], rounds: [{ round: 1, a: 1, b: 2 }] })
  });
});


test("PadelIQ procesa resultados en orden cronológico aunque lleguen desordenados", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-padeliq-order";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "PadelIQ E2E",
      type: "AMERICANO",
      pairCount: 4,
      courts: 2,
      courtNames: ["Cancha Uno", "Cancha Dos"]
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id,
      pairs: [
        { id: 1, name: "Pareja Uno" },
        { id: 2, name: "Pareja Dos" },
        { id: 3, name: "Pareja Tres" },
        { id: 4, name: "Pareja Cuatro" }
      ],
      rounds: [
        { round: 1, a: 1, b: 2 },
        { round: 1, a: 1, b: 3 }
      ]
    }));
    localStorage.setItem(`argenpadel-piloto-results-${id}`, JSON.stringify([
      {
        id: 2, stage: 1, pairA: 1, pairB: 3, scoreA: 6, scoreB: 4,
        tbA: 0, tbB: 0, status: "FINALIZADO", date: "2026-09-30"
      },
      {
        id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 4,
        tbA: 0, tbB: 0, status: "FINALIZADO", date: "2026-09-29"
      }
    ]));
  });

  await page.goto("/cuadro");
  await expect(page.getByRole("heading", { name: "Evolución de rendimiento" })).toBeVisible();
  const panel = page.getByRole("region", { name: "PadelIQ" });
  await expect(panel.getByText("Pareja Uno")).toBeVisible();
  await expect(panel.getByText("1535", { exact: true })).toBeVisible();
  await expect(panel.getByText("2 partidos · 2 victorias · 0 derrotas")).toBeVisible();
  const cards = panel.locator('[data-testid="padeliq-card"]');
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(0)).toContainText("Pareja Uno");
  await expect(cards.nth(0)).toContainText("1535");
  await expect.poll(() => page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-e2e-padeliq-order") || "{}");
    return state.padelIQ?.["1"]?.rating ?? null;
  })).toBe(1535);
});


test("PadelIQ muestra las parejas ordenadas por rating actual", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-padeliq-ranking";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Ranking PadelIQ E2E", type: "AMERICANO",
      pairCount: 4, courts: 2, courtNames: ["Cancha Uno", "Cancha Dos"]
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id,
      pairs: [
        { id: 1, name: "Pareja Uno" }, { id: 2, name: "Pareja Dos" },
        { id: 3, name: "Pareja Tres" }, { id: 4, name: "Pareja Cuatro" }
      ],
      rounds: [{ round: 1, a: 1, b: 2 }]
    }));
    localStorage.setItem(`argenpadel-piloto-results-${id}`, JSON.stringify([
      { id: 1, stage: 1, pairA: 1, pairB: 2, scoreA: 6, scoreB: 0, status: "FINALIZADO", date: "2026-09-29" },
      { id: 2, stage: 1, pairA: 3, pairB: 4, scoreA: 6, scoreB: 4, status: "FINALIZADO", date: "2026-09-30" }
    ]));
  });
  await page.goto("/cuadro");
  const panel = page.getByRole("region", { name: "PadelIQ" });
  const cards = panel.getByTestId("padeliq-card");
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(0)).toContainText("Pareja Uno");
  await expect(cards.nth(1)).toContainText("Pareja Tres");
});


test("la clasificación identifica explícitamente la columna PadelIQ", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-padeliq-label";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Etiqueta IQ E2E", type: "AMERICANO",
      pairCount: 2, courts: 1, courtNames: ["Cancha Uno"]
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id, duration: "20",
      pairs: [{ id: 1, name: "Pareja Uno" }, { id: 2, name: "Pareja Dos" }],
      rounds: [{ round: 1, a: 1, b: 2 }]
    }));
  });
  await page.goto("/etapa-clasificacion");
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByText("IQ", { exact: true })).toBeVisible();
  await expect(page.getByText("PJ", { exact: true })).toBeVisible();
  await expect(page.getByText("PTS", { exact: true })).toBeVisible();
});
