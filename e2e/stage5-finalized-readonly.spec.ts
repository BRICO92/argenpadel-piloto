import { expect, test } from "@playwright/test";

test("Mesa no permite persistir cambios de programación en un torneo FINALIZADO", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-stage5-finalized-readonly";
    const fixture = {
      tournamentId: id,
      pairs: [
        { id: 1, a: 101, b: 102, name: "Pareja Uno" },
        { id: 2, a: 201, b: 202, name: "Pareja Dos" },
      ],
      rounds: [{ round: 1, a: 1, b: 2 }],
    };
    const schedule = [{
      id: 1,
      date: "2099-10-01",
      time: "18:00",
      court: 1,
      a: "Pareja Uno",
      b: "Pareja Dos",
      aId: 1,
      bId: 2,
      source: "CLASIFICACION",
      status: "PROGRAMADO",
    }];

    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "Torneo Finalizado E2E",
      type: "AMERICANO",
      courts: 2,
      category: "6ta",
      americanoDuration: 30,
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify(fixture));
    localStorage.setItem(`argenpadel-piloto-schedule-${id}`, JSON.stringify(schedule));
    localStorage.setItem(`argenpadel-piloto-tournament-state-${id}`, JSON.stringify({
      tournamentId: id,
      phase: "FINALIZADO",
      fixture,
      schedule,
      results: [],
    }));
  });

  await page.goto("/mesa");

  const dateInput = page.locator("#programar-1 input[type=date]");
  await expect(dateInput).toHaveValue("2099-10-01");

  await dateInput.fill("2099-10-02");

  await expect(page.getByText("No se pudo guardar la programación.", { exact: false })).toBeVisible();

  const persisted = await page.evaluate((id) => {
    const state = JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-" + id) || "null");
    return {
      date: state?.schedule?.[0]?.date,
      phase: state?.phase,
    };
  }, "e2e-stage5-finalized-readonly");

  expect(persisted).toEqual({
    date: "2099-10-01",
    phase: "FINALIZADO",
  });
});
