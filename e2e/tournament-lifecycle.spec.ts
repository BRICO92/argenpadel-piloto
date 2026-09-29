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
