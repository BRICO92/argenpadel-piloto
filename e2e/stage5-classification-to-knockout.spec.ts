import { expect, test } from "@playwright/test";

test("cerrar clasificación entrega sus resultados al cuadro sin perder el estado canónico", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-stage5-classification-to-knockout";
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
    const fixture = { tournamentId: id, duration: "20", pairs, rounds };

    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "Puente clasificación-cuadro E2E",
      type: "AMERICANO",
      pairCount: 4,
      courts: 2
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify(fixture));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify({
      tournamentId: id,
      phase: "CLASIFICACION",
      fixture,
      results: []
    }));
  });

  await page.goto("/etapa-clasificacion");
  await expect(page.getByText("0 / 6 partidos")).toBeVisible();

  for (let i = 0; i < 6; i++) {
    await page.getByLabel("Games pareja A").fill("6");
    await page.getByLabel("Games pareja B").fill("4");
    await page.getByRole("button", { name: /FINALIZAR PARTIDO/ }).click();
    await expect.poll(() => page.evaluate((id) => {
      const results = JSON.parse(
        localStorage.getItem(`argenpadel-piloto-results-${id}`) || "[]"
      );
      return results.length;
    }, "e2e-stage5-classification-to-knockout")).toBe(i + 1);
  }

  await expect(page.getByText("Clasificación cerrada · sigue el cuadro final")).toBeVisible();

  const stateBefore = await page.evaluate((id) => JSON.parse(
    localStorage.getItem(`argenpadel-piloto-tournament-state-${id}`) || "null"
  ), "e2e-stage5-classification-to-knockout");

  expect(stateBefore.phase).toBe("CUADRO");
  expect(stateBefore.results).toHaveLength(6);
  expect(stateBefore.knockout?.rounds?.[0]).toHaveLength(2);
  expect(stateBefore.knockout?.rounds?.[0]?.every(
    (match: { a: unknown; b: unknown }) => match.a && match.b
  )).toBe(true);

  await page.goto("/cuadro");
  await expect(page.getByRole("link", { name: "6. Cuadro final" })).toBeVisible();
  await expect(page.locator("#match-0-0")).toBeVisible();
  await expect(page.locator("#match-0-1")).toBeVisible();

  const stateAfter = await page.evaluate((id) => JSON.parse(
    localStorage.getItem(`argenpadel-piloto-tournament-state-${id}`) || "null"
  ), "e2e-stage5-classification-to-knockout");

  expect(stateAfter.phase).toBe("CUADRO");
  expect(stateAfter.results).toHaveLength(6);
  expect(stateAfter.knockout?.rounds?.[0]).toHaveLength(2);
});
