import { expect, test } from "@playwright/test";

test("el perfil de jugador resuelve el ID real y consume el archivo histórico", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-stage5-player-profile";
    const fixture = {
      tournamentId: id,
      pairs: [
        { id: 1, a: 101, b: 102, name: "Jugador Uno / Jugador Dos" },
        { id: 2, a: 201, b: 202, name: "Rival Uno / Rival Dos" }
      ]
    };
    const result = {
      id: "match-1",
      pairA: 1,
      pairB: 2,
      scoreA: 6,
      scoreB: 4,
      status: "FINALIZADO",
      date: "2026-10-01T18:00:00.000Z"
    };
    const archive = {
      id: "archivo-stage5-1",
      name: "Torneo Histórico E2E",
      phase: "FINALIZADO",
      finalizedAt: "2026-10-01T20:00:00.000Z",
      fixture,
      results: [result]
    };

    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "Torneo Perfil E2E",
      type: "AMERICANO",
      category: "6ta",
      pairCount: 1,
      courts: 1
    }));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify({
      tournamentId: id,
      phase: "CUADRO",
      tournament: { category: "6ta" },
      fixture,
      results: [result]
    }));
    localStorage.setItem("argenpadel-piloto-tournament-history", JSON.stringify([archive]));
  });

  await page.goto("/jugadores/101");

  await expect(page.getByRole("heading", { name: "Jugador Uno" })).toBeVisible();
  await expect(page.getByText("Torneo Histórico E2E", { exact: true })).toBeVisible();
  await expect(page.locator("#torneos").getByText("1 victorias · 0 derrotas", { exact: true })).toBeVisible();

  await page.goto("/jugadores/102");

  await expect(page.getByRole("heading", { name: "Jugador Dos" })).toBeVisible();
  await expect(page.getByText("Torneo Histórico E2E", { exact: true })).toBeVisible();
});
