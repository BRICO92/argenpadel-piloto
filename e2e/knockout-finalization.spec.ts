import { expect, test } from "@playwright/test";

test("cuadro ATP avanza ganadores y finaliza el torneo en solo lectura", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-knockout-final";
    const pairs = [
      { id: 1, name: "Pareja Uno" },
      { id: 2, name: "Pareja Dos" },
      { id: 3, name: "Pareja Tres" },
      { id: 4, name: "Pareja Cuatro" }
    ];
    const rounds = [
      { round: 1, a: 1, b: 2 }, { round: 1, a: 3, b: 4 },
      { round: 2, a: 1, b: 3 }, { round: 2, a: 2, b: 4 },
      { round: 3, a: 1, b: 4 }, { round: 3, a: 2, b: 3 }
    ];
    const results = rounds.map((m, i) => ({
      id: i + 1, stage: m.round, pairA: m.a, pairB: m.b,
      scoreA: 6, scoreB: 4, status: "FINALIZADO"
    }));
    const fixture = { tournamentId: id, duration: "20", pairs, rounds };
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Cuadro final E2E", type: "AMERICANO", pairCount: 4, courts: 2
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify(fixture));
    localStorage.setItem(`argenpadel-piloto-results-${id}`, JSON.stringify(results));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify({
      tournamentId: id, version: 1, phase: "CUADRO", fixture, results, schedule: []
    }));
  });

  await page.goto("/cuadro");
  const semifinal1 = page.locator("#match-0-0");
  await expect(semifinal1).toBeVisible();
  await expect(semifinal1.getByText("Pareja Uno")).toBeVisible();
  await expect(semifinal1.getByText("Pareja Cuatro")).toBeVisible();

  const enterScore = async (match: ReturnType<typeof page.locator>) => {
    for (let i = 0; i < 6; i++) await match.getByRole("button", { name: "game" }).nth(0).click();
    for (let i = 0; i < 4; i++) await match.getByRole("button", { name: "game" }).nth(1).click();
    await match.getByRole("button", { name: "Confirmar resultado" }).click();
  };

  await enterScore(semifinal1);
  await expect(page.locator("#match-1-0").getByText("Pareja Uno")).toBeVisible();

  const semifinal2 = page.locator("#match-0-1");
  await enterScore(semifinal2);
  await expect(page.locator("#match-1-0").getByText("Pareja Uno")).toBeVisible();
  await expect(page.locator("#match-1-0").getByText("Pareja Dos")).toBeVisible();

  const finalMatch = page.locator("#match-1-0");
  await enterScore(finalMatch);
  await expect(page.getByText("TORNEO FINALIZADO", { exact: true })).toBeVisible();
  await expect(page.getByText("CAMPEÓN", { exact: true })).toBeVisible();

  await expect.poll(() => page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-e2e-knockout-final") || "null");
    return state?.phase;
  })).toBe("FINALIZADO");

  const archiveCheck = await page.evaluate((id) => ({
    archive: JSON.parse(localStorage.getItem("argenpadel-piloto-archive-" + id) || "null"),
    history: JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-history") || "[]")
  }), "e2e-knockout-final");
  expect(archiveCheck.archive?.phase).toBe("FINALIZADO");
  expect(archiveCheck.archive?.champion?.id).toBe(1);
  expect(archiveCheck.archive?.knockout?.closed).toBe(true);
  expect(archiveCheck.archive?.knockout?.champion?.id).toBe(1);
  expect(archiveCheck.archive?.results?.some((result: { stage: number; pairA: number; pairB: number }) =>
    Number(result.stage) >= 1000 &&
    ((Number(result.pairA) === 1 && Number(result.pairB) === 2) ||
      (Number(result.pairA) === 2 && Number(result.pairB) === 1))
  )).toBe(true);
  expect(archiveCheck.history.filter((item: { id: string }) => item.id === "e2e-knockout-final")).toHaveLength(1);

  await page.reload();
  await expect(page.getByText("TORNEO FINALIZADO", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar resultado" })).toHaveCount(0);
  const historyAfterReload = await page.evaluate(() => JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-history") || "[]"));
  expect(historyAfterReload.filter((item: { id: string }) => item.id === "e2e-knockout-final")).toHaveLength(1);
});
