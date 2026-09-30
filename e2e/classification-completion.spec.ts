import { expect, test } from "@playwright/test";

test("cerrar clasificación completa guarda resultados y prepara el cuadro final", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-clasificacion-completa";
    const pairs = [
      { id: 1, name: "Pareja Uno" },
      { id: 2, name: "Pareja Dos" },
      { id: 3, name: "Pareja Tres" },
      { id: 4, name: "Pareja Cuatro" }
    ];
    const rounds = [
      { round: 1, a: 1, b: 2 },
      { round: 1, a: 3, b: 4 },
      { round: 2, a: 1, b: 3 },
      { round: 2, a: 2, b: 4 },
      { round: 3, a: 1, b: 4 },
      { round: 3, a: 2, b: 3 }
    ];
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Cierre clasificación E2E",
      type: "AMERICANO", pairCount: 4, courts: 2
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id, duration: "20", pairs, rounds
    }));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify({
      tournamentId: id, phase: "CLASIFICACION", fixture: { tournamentId: id, duration: "20", pairs, rounds }, results: []
    }));
  });

  await page.goto("/etapa-clasificacion");
  await expect(page.getByText("0 / 6 partidos")).toBeVisible();

  for (let i = 0; i < 6; i++) {
    await page.getByLabel("Games pareja A").fill("6");
    await page.getByLabel("Games pareja B").fill("4");
    await page.getByRole("button", { name: /FINALIZAR PARTIDO/ }).click();
    await expect.poll(() => page.evaluate(() => {
      const id = "e2e-clasificacion-completa";
      const results = JSON.parse(localStorage.getItem(`argenpadel-piloto-results-${id}`) || "[]");
      return results.length;
    })).toBe(i + 1);
  }

  await expect(page.getByText("Clasificación cerrada · sigue el cuadro final")).toBeVisible();
  const state = await page.evaluate(() => JSON.parse(
    localStorage.getItem("argenpadel-piloto-tournament-state-e2e-clasificacion-completa") || "null"
  ));
  expect(state.phase).toBe("CUADRO");
  expect(state.results).toHaveLength(6);
  expect(state.knockout.rounds[0]).toHaveLength(2);
  expect(state.knockout.rounds[0].every((match: { a: unknown; b: unknown }) => match.a && match.b)).toBe(true);
  expect(state.schedule.filter((match: { source?: string }) => match.source === "CUADRO")).toHaveLength(2);
});
