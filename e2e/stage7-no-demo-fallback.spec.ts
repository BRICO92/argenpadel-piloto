import { expect, test } from "@playwright/test";

test("Torneo no muestra datos demo mientras hidrata un torneo real", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-stage7-no-demo";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "Torneo Real E2E",
      type: "AMERICANO",
      category: "6ta",
      courts: 2,
      pairCount: 4,
    }));
  });

  await page.goto("/torneo");

  await expect(page.getByText("Juan Pérez / Pedro Gómez", { exact: false })).toHaveCount(0);
  await expect(page.getByText("Carlos Díaz / Martín López", { exact: false })).toHaveCount(0);
  await expect(page.getByText("Nicolás Ruiz / Lucas Fernández", { exact: false })).toHaveCount(0);
  await expect(page.getByText("Tomás Silva / Santiago Torres", { exact: false })).toHaveCount(0);
  await expect(page.getByText("Club Central", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Americano 6ta", { exact: true })).toHaveCount(0);
});
