import { expect, test } from "@playwright/test";

test("la agenda conserva fecha, hora y cancha después de recargar", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-schedule-reload";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "Agenda persistente E2E",
      type: "AMERICANO",
      pairCount: 4,
      courts: 3,
      courtNames: ["Cancha Azul", "Cancha Roja", "Cancha Verde"],
      americanoDuration: "20"
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id,
      duration: "20",
      pairs: [{ id: 1, name: "Pareja Uno" }, { id: 2, name: "Pareja Dos" }],
      rounds: [{ round: 1, a: 1, b: 2 }]
    }));
    localStorage.setItem(`argenpadel-piloto-schedule-${id}`, JSON.stringify([{
      id: 1,
      date: "2026-10-05",
      time: "18:30",
      court: 2,
      a: "Pareja Uno",
      b: "Pareja Dos",
      aId: 1,
      bId: 2,
      source: "CLASIFICACION",
      status: "PROGRAMADO"
    }]));
  });

  await page.goto("/mesa");
  const match = page.locator("#programar-1");
  await expect(match).toBeVisible();
  await expect(match.locator('input[type="date"]')).toHaveValue("2026-10-05");
  await expect(match.locator('input[type="time"]')).toHaveValue("18:30");
  await expect(match.locator("select")).toHaveValue("2");

  await page.reload();

  const reloadedMatch = page.locator("#programar-1");
  await expect(reloadedMatch.locator('input[type="date"]')).toHaveValue("2026-10-05");
  await expect(reloadedMatch.locator('input[type="time"]')).toHaveValue("18:30");
  await expect(reloadedMatch.locator("select")).toHaveValue("2");

  const persisted = await page.evaluate(() => JSON.parse(
    localStorage.getItem("argenpadel-piloto-schedule-e2e-schedule-reload") || "[]"
  ));
  expect(persisted).toHaveLength(1);
  expect(persisted[0]).toMatchObject({
    tournamentId: undefined,
    date: "2026-10-05",
    time: "18:30",
    court: 2
  });
});
