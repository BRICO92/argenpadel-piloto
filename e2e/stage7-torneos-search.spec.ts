import { expect, test } from "@playwright/test";

test("Torneos permite filtrar formatos desde la búsqueda", async ({ page }) => {
  await page.goto("/torneos");

  const search = page.getByRole("textbox", { name: "Buscar torneos y formatos" });
  await expect(search).toBeVisible();
  await expect(page.getByRole("link", { name: /Americano/ })).toBeVisible();

  await search.fill("americano");

  await expect(page.getByRole("link", { name: /Americano/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Historial de torneos/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /SUMA 10/ })).toHaveCount(0);
});

test("Torneos informa cuando no hay coincidencias", async ({ page }) => {
  await page.goto("/torneos");

  await page.getByRole("textbox", { name: "Buscar torneos y formatos" }).fill("xyz-no-existe");

  await expect(page.getByRole("status")).toContainText("No encontramos una competencia");
});
