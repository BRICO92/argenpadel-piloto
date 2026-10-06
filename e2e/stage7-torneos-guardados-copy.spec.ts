import { expect, test } from "@playwright/test";

test("Torneos describe Torneos guardados como historial de finalizados", async ({ page }) => {
  await page.goto("/torneos");

  const card = page.getByRole("link", { name: /Historial de torneos/i });
  await expect(card).toBeVisible();
  await expect(card).toContainText("competencias finalizadas");
  await expect(card).toContainText("campeones");
  await expect(card).toHaveAttribute("href", "/torneos-guardados");
});
