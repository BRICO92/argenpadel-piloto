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

test("stage 7: password recovery is safely disabled while Supabase is off", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByRole("button", { name: "Recuperar contraseña" }).click();
  await expect(page.locator("p[role=\"alert\"]")).toContainText("autenticación todavía no está configurada");
});

test("stage 7: password update route rejects access while Supabase is off", async ({ page }) => {
  await page.goto("/admin/update-password");
  await expect(page.getByRole("heading", { name: "Crear contraseña" })).toBeVisible();
  await expect(page.locator("p[role=\"alert\"]")).toContainText("autenticación todavía no está configurada");
  await expect(page.getByRole("link", { name: "Volver al acceso de administración" })).toBeVisible();
});

test("stage 7: auth callback fails closed while Supabase is disabled", async ({ page }) => {
  await page.goto("/auth/callback?type=invite&token_hash=invalid-test-token");
  await expect(page.getByRole("heading", { name: "Activación de cuenta" })).toBeVisible();
  await expect(page.locator("p[role=\"status\"]")).toContainText("autenticación todavía no está habilitada");
  await expect(page.getByRole("link", { name: "Ir al acceso de administración" })).toBeVisible();
});
