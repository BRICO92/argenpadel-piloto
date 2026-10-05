import { expect, test } from "@playwright/test";

test("Torneo muestra el nombre y metadatos de la configuración activa aunque el estado no tenga tournament", async ({ page }) => {
  await page.route("**/rest/v1/app_shared_state**", route => route.abort());

  await page.addInitScript(() => {
    const id = "e2e-stage7-tournament-meta";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "Americano Primavera E2E",
      clubName: "Club E2E",
      type: "AMERICANO",
      category: "6ta",
      gender: "MASCULINO",
      americanoDuration: "30",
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

  await expect(page.getByRole("heading", { name: /Americano Primavera E2E/ })).toBeVisible();
  await expect(page.getByText("Club E2E", { exact: true })).toBeVisible();
  await expect(page.getByText("MASCULINO", { exact: true })).toBeVisible();
  await expect(page.getByText("6ta", { exact: true })).toBeVisible();
  await expect(page.getByText("30 min", { exact: true }).first()).toBeVisible();
});
