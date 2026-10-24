import { expect, test } from "@playwright/test";

const routes = [
  "/",
  "/administracion",
  "/administracion/torneos",
  "/torneos",
  "/torneos-guardados",
  "/nuevo-torneo",
  "/torneo",
  "/americano",
  "/clasificacion",
  "/etapa-clasificacion",
  "/cuadro",
  "/manual-admin",
  "/mesa",
  "/historial-torneos",
  "/historial-parejas",
  "/categorias",
  "/jugadores",
];

for (const route of routes) {
  test(`la pantalla ${route} carga sin errores de navegador`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    const response = await page.goto(route, { waitUntil: "domcontentloaded" });

    expect(response, `No hubo respuesta HTTP para ${route}`).not.toBeNull();
    expect(response!.status(), `Respuesta HTTP de ${route}`).toBe(200);
    await expect(page.locator("body")).not.toBeEmpty();
    await expect(page.locator("main").first(), `La pantalla ${route} debe mostrar su contenido principal`).toBeVisible();
    expect(pageErrors, `Errores JavaScript en ${route}`).toEqual([]);
  });
}
