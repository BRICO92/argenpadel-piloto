import { expect, test } from "@playwright/test";

test("Torneo no muestra datos demo mientras hidrata un torneo real", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id: "e2e-stage7-no-demo",
      createdAt: "e2e-stage7-no-demo",
      tournamentName: "Torneo Real E2E",
      type: "AMERICANO",
      category: "6ta",
      courts: 2,
      pairCount: 4,
    }));
  });

  await page.goto("/torneo");

  for (const demoPair of [
    "Juan Pérez / Pedro Gómez",
    "Carlos Díaz / Martín López",
    "Nicolás Ruiz / Lucas Fernández",
    "Tomás Silva / Santiago Torres",
  ]) {
    await expect(page.getByText(demoPair, { exact: false })).toHaveCount(0);
  }
});
