import { expect, test } from "@playwright/test";

test("Torneo no muestra datos demo mientras hidrata un torneo sin datos", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-stage7-empty-tournament";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "Torneo Real E2E",
      type: "AMERICANO",
      category: "6ta",
      courts: 2,
      pairCount: 4,
    }));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify({
      tournamentId: id,
      phase: "CONFIGURACION",
      fixture: { pairs: [] },
      results: [],
      schedule: [],
      knockout: null,
    }));
  });

  await page.goto("/torneo");

  await expect(page.getByRole("heading", { name: /Torneo Real E2E/ })).toBeVisible();
  await expect(page.getByText("Juan Pérez / Pedro Gómez", { exact: false })).toHaveCount(0);
  await expect(page.getByText("Cancha 2", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Club Central", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Americano 6ta", { exact: true })).toHaveCount(0);
});
