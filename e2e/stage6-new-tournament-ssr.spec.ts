import { expect, test } from "@playwright/test";

test("Nuevo torneo carga correctamente y no depende de localStorage durante el render inicial", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/nuevo-torneo");
  await expect(page.getByRole("heading", { name: /Crear torneo/i })).toBeVisible();
  await expect(page.getByText("Nombre de la competencia")).toBeVisible();

  expect(errors).not.toContain("localStorage is not defined");
  expect(errors.filter((message) => /localStorage is not defined/i.test(message))).toHaveLength(0);
});
