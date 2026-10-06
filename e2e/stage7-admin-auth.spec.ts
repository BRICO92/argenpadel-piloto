import { test, expect } from "@playwright/test";

test("stage 7: admin finance requires authentication", async ({ page }) => {
  await page.goto("/admin/finanzas");
  await expect(page.getByRole("heading", { name: "Acceso de administración" })).toBeVisible();
  await expect(page.getByText("información y operaciones privadas")).toBeVisible();
});

test("stage 7: admin courts requires authentication", async ({ page }) => {
  await page.goto("/admin/canchas");
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByRole("heading", { name: "Acceso de administración" })).toBeVisible();
});

test("stage 7: admin operation requires authentication", async ({ page }) => {
  await page.goto("/admin/operacion-pro");
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByRole("heading", { name: "Acceso de administración" })).toBeVisible();
});
