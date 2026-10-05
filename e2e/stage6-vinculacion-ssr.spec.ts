import { expect, test } from "@playwright/test";

test("Vinculación carga correctamente sin depender de localStorage durante el render inicial", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/vinculacion");
  await expect(page.getByRole("heading", { name: /Inscribir jugadores/i })).toBeVisible();

  expect(errors.filter((message) => /localStorage is not defined/i.test(message))).toHaveLength(0);
});
