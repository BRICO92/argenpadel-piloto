import { expect, test } from "@playwright/test";

test("corregir una semifinal reemplaza el avance anterior y limpia el cruce siguiente", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-knockout-correction";
    const pairs = [
      { id: 1, name: "Pareja Uno" },
      { id: 2, name: "Pareja Dos" },
      { id: 3, name: "Pareja Tres" },
      { id: 4, name: "Pareja Cuatro" }
    ];
    const fixture = {
      tournamentId: id,
      duration: "20",
      pairs,
      rounds: [
        { round: 1, a: 1, b: 2 }, { round: 1, a: 3, b: 4 },
        { round: 2, a: 1, b: 3 }, { round: 2, a: 2, b: 4 },
        { round: 3, a: 1, b: 4 }, { round: 3, a: 2, b: 3 }
      ]
    };
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Corrección E2E", type: "AMERICANO", pairCount: 4, courts: 2
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify(fixture));
    const results = fixture.rounds.map((m, i) => ({ id: i + 1, stage: m.round, pairA: m.a, pairB: m.b, scoreA: 6, scoreB: 4, status: "FINALIZADO" }));
    localStorage.setItem(`argenpadel-piloto-results-${id}`, JSON.stringify(results));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify({
      tournamentId: id, version: 1, phase: "CUADRO", fixture, results, schedule: []
    }));
  });

  await page.goto("/cuadro");
  const enterScore = async (match: ReturnType<typeof page.locator>) => {
    for (let i = 0; i < 6; i++) await match.getByRole("button", { name: "game" }).nth(0).click();
    for (let i = 0; i < 4; i++) await match.getByRole("button", { name: "game" }).nth(1).click();
    await match.getByRole("button", { name: "Confirmar resultado" }).click();
  };

  const semifinal1 = page.locator("#match-0-0");
  const semifinal2 = page.locator("#match-0-1");
  await expect(semifinal1).toBeVisible();
  await enterScore(semifinal1);
  await enterScore(semifinal2);

  const finalMatch = page.locator("#match-1-0");
  await expect(finalMatch.getByText("Pareja Uno")).toBeVisible();
  await expect(finalMatch.getByText("Pareja Dos")).toBeVisible();

  await semifinal1.getByRole("button", { name: "Corregir marcador" }).click();
  for (let i = 0; i < 2; i++) await semifinal1.getByRole("button", { name: "corregir" }).nth(0).click();
  for (let i = 0; i < 2; i++) await semifinal1.getByRole("button", { name: "game" }).nth(1).click();
  await semifinal1.getByRole("button", { name: "Guardar corrección" }).click();

  await expect(finalMatch.getByText("Pareja Cuatro")).toBeVisible();
  await expect(finalMatch.getByText("Pareja Dos")).toBeVisible();
  const state = await page.evaluate(() => JSON.parse(
    localStorage.getItem("argenpadel-piloto-tournament-state-e2e-knockout-correction") || "null"
  ));
  expect(state.knockout.rounds[1][0].a.id).toBe(4);
  expect(state.knockout.rounds[1][0].winner).toBeNull();
  expect(state.knockout.closed).toBe(false);
});


test("corregir un cuarto de final invalida semifinal y final ya cargadas", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-knockout-deep-correction";
    const pairs = Array.from({ length: 8 }, (_, index) => ({
      id: index + 1, name: `Pareja ${index + 1}`
    }));
    const fixture = {
      tournamentId: id, duration: "20", pairs,
      rounds: [
        { round: 1, a: 1, b: 8 }, { round: 1, a: 4, b: 5 },
        { round: 1, a: 2, b: 7 }, { round: 1, a: 3, b: 6 },
        { round: 2, a: 1, b: 4 }, { round: 2, a: 2, b: 3 },
        { round: 3, a: 1, b: 2 }
      ]
    };
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Corrección profunda E2E", type: "AMERICANO", pairCount: 8, courts: 2
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify(fixture));
    const results = fixture.rounds.map((m, i) => ({ id: i + 1, stage: m.round, pairA: m.a, pairB: m.b, scoreA: 6, scoreB: 4, status: "FINALIZADO" }));
    localStorage.setItem(`argenpadel-piloto-results-${id}`, JSON.stringify(results));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify({
      tournamentId: id, version: 1, phase: "CUADRO", fixture, results, schedule: []
    }));
  });

  await page.goto("/cuadro");
  const qf1 = page.locator("#match-0-0");
  const qf2 = page.locator("#match-0-1");
  const qf3 = page.locator("#match-0-2");
  const qf4 = page.locator("#match-0-3");
  const semifinal = page.locator("#match-1-0");
  const semifinal2 = page.locator("#match-1-1");
  const enterScore = async (match: ReturnType<typeof page.locator>) => {
    for (let i = 0; i < 6; i++) await match.getByRole("button", { name: "game" }).nth(0).click();
    for (let i = 0; i < 4; i++) await match.getByRole("button", { name: "game" }).nth(1).click();
    await match.getByRole("button", { name: "Confirmar resultado" }).click();
  };

  await expect(qf1).toBeVisible();
  await enterScore(qf1);
  await enterScore(qf2);
  await enterScore(qf3);
  await enterScore(qf4);
  await enterScore(semifinal);
  await enterScore(semifinal2);
  const finalMatch = page.locator("#match-2-0");
  await expect(finalMatch).toBeVisible();
  await expect(finalMatch.getByText("Pareja 2")).toBeVisible();

  await qf1.getByRole("button", { name: "Corregir marcador" }).click();
  for (let i = 0; i < 2; i++) await qf1.getByRole("button", { name: "corregir" }).nth(0).click();
  for (let i = 0; i < 2; i++) await qf1.getByRole("button", { name: "game" }).nth(1).click();
  await qf1.getByRole("button", { name: "Guardar corrección" }).click();

  await expect(semifinal.getByRole("button", { name: "Confirmar resultado" })).toBeVisible();
  await expect(finalMatch.getByText("Esperando ganador")).toBeVisible();
  const state = await page.evaluate(() => JSON.parse(
    localStorage.getItem("argenpadel-piloto-tournament-state-e2e-knockout-deep-correction") || "null"
  ));
  expect(state.knockout.rounds[1][0].winner).toBeNull();
  expect(state.knockout.saved["1-0"]).toBeUndefined();
  expect(state.knockout.saved["2-0"]).toBeUndefined();
  expect(state.knockout.rounds[1][1].winner).toBe(2);
  expect(state.knockout.rounds[2][0].a).toBeNull();
  expect(state.knockout.rounds[2][0].b.id).toBe(2);
  expect(state.knockout.rounds[2][0].winner).toBeNull();
});
