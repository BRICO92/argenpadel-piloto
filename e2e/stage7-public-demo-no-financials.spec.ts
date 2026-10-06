import { expect, test } from "@playwright/test";

test("la vista pública del torneo demo no expone ni consulta finanzas", async ({ page }) => {
  const financialRequests:string[] = [];
  page.on("request", request => {
    if (request.url().includes("financial_transactions")) financialRequests.push(request.url());
  });

  await page.goto("/torneo-demo");
  await page.waitForLoadState("networkidle");

  await expect(page.getByText("Solo administración")).toBeVisible();
  await expect(page.getByText("INGRESOS TORNEO")).toHaveCount(0);
  await expect(page.getByText("EGRESOS TORNEO")).toHaveCount(0);
  expect(financialRequests).toHaveLength(0);
});
