import { expect, test } from "@playwright/test";

test("un enlace compartido abre el torneo solicitado aunque otro torneo esté activo", async ({ page }) => {
  const requestedId = "stage7-shared-tournament";
  const activeId = "stage7-other-active-tournament";

  await page.addInitScript(({ requestedId, activeId }) => {
    const requestedState = {
      tournamentId: requestedId,
      phase: "CONFIGURACION",
      tournament: {
        id: requestedId,
        name: "Americano Compartido 6ta",
        club: "Club Compartido",
        type: "AMERICANO",
        category: "6ta",
        gender: "MASCULINO",
      },
      fixture: { pairs: [] },
      results: [],
      schedule: [],
      knockout: null,
      padeliq: {},
    };

    localStorage.setItem(
      "argenpadel-pilot-config",
      JSON.stringify({
        id: activeId,
        tournamentName: "Otro Torneo Activo",
        clubName: "Otro Club",
        type: "AMERICANO",
        category: "4ta",
        gender: "MASCULINO",
        createdAt: activeId,
      }),
    );
    localStorage.setItem(
      `argenpadel-piloto-tournament-state-${requestedId}`,
      JSON.stringify(requestedState),
    );

    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async ({ url }: { url: string }) => {
        (window as Window & { __sharedTournamentUrl?: string }).__sharedTournamentUrl = url;
      },
    });
  }, { requestedId, activeId });

  await page.route("**/rest/v1/app_shared_state**", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "[]",
    });
  });

  await page.goto(`/torneo?tournamentId=${requestedId}`);
  await expect(page.getByRole("heading", { name: /Americano Compartido 6ta/ })).toBeVisible();
  await expect(page.getByText("Otro Torneo Activo")).toHaveCount(0);

  await page.getByRole("button", { name: "Compartir" }).click();
  const sharedUrl = await page.evaluate(
    () => (window as Window & { __sharedTournamentUrl?: string }).__sharedTournamentUrl,
  );

  expect(sharedUrl).toContain(`tournamentId=${requestedId}`);
});
