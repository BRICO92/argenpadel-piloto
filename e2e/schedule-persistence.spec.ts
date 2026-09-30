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
    date: "2026-10-05",
    time: "18:30",
    court: 2
  });
});


test("rechaza programar a una pareja antes de completar sus 30 minutos de descanso", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-pair-rest";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Descanso E2E", type: "AMERICANO",
      pairCount: 4, courts: 2, courtNames: ["Cancha Uno", "Cancha Dos"], americanoDuration: "20"
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id, duration: "20",
      pairs: [{ id: 1, name: "Pareja Uno" }, { id: 2, name: "Pareja Dos" }],
      rounds: [{ round: 1, a: 1, b: 2 }, { round: 2, a: 1, b: 2 }]
    }));
    localStorage.setItem(`argenpadel-piloto-schedule-${id}`, JSON.stringify([
      { id: 1, date: "2026-10-05", time: "18:30", court: 1, a: "Pareja Uno", b: "Pareja Dos", aId: 1, bId: 2, source: "CLASIFICACION", status: "PROGRAMADO" },
      { id: 2, date: "", time: "", court: 2, a: "Pareja Uno", b: "Pareja Dos", aId: 1, bId: 2, source: "CLASIFICACION", status: "PENDIENTE" }
    ]));
  });

  await page.goto("/mesa");
  const secondMatch = page.locator("#programar-2");
  await expect(secondMatch).toBeVisible();
  await secondMatch.locator('input[type="date"]').fill("2026-10-05");
  await secondMatch.locator("select").selectOption("2");
  await secondMatch.locator('input[type="time"]').fill("19:10");

  await expect(page.locator('div[role="alert"]').filter({ hasText: "No se puede programar" })).toBeVisible();
  await expect(secondMatch.locator('input[type="time"]')).toHaveValue("");
  const saved = await page.evaluate(() => JSON.parse(
    localStorage.getItem("argenpadel-piloto-schedule-e2e-pair-rest") || "[]"
  ));
  expect(saved.find((match: { id: number }) => match.id === 2)?.time).toBe("");
});

test("rechaza programar dos partidos en la misma cancha y horario", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-court-overlap";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Conflicto de cancha E2E", type: "AMERICANO",
      pairCount: 4, courts: 2, courtNames: ["Cancha Uno", "Cancha Dos"], americanoDuration: "20"
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id, duration: "20",
      pairs: [{ id: 1, name: "Pareja Uno" }, { id: 2, name: "Pareja Dos" }, { id: 3, name: "Pareja Tres" }, { id: 4, name: "Pareja Cuatro" }],
      rounds: [{ round: 1, a: 1, b: 2 }, { round: 2, a: 3, b: 4 }]
    }));
    localStorage.setItem(`argenpadel-piloto-schedule-${id}`, JSON.stringify([
      { id: 1, date: "2026-10-05", time: "18:30", court: 1, a: "Pareja Uno", b: "Pareja Dos", aId: 1, bId: 2, source: "CLASIFICACION", status: "PROGRAMADO" },
      { id: 2, date: "", time: "", court: 1, a: "Pareja Tres", b: "Pareja Cuatro", aId: 3, bId: 4, source: "CLASIFICACION", status: "PENDIENTE" }
    ]));
  });

  await page.goto("/mesa");
  const secondMatch = page.locator("#programar-2");
  await expect(secondMatch).toBeVisible();
  await secondMatch.locator('input[type="date"]').fill("2026-10-05");
  await secondMatch.locator('input[type="time"]').fill("18:30");

  await expect(page.locator('div[role="alert"]').filter({ hasText: "No se puede programar" })).toBeVisible();
  await expect(secondMatch.locator('input[type="time"]')).toHaveValue("");
  const saved = await page.evaluate(() => JSON.parse(
    localStorage.getItem("argenpadel-piloto-schedule-e2e-court-overlap") || "[]"
  ));
  expect(saved.find((match: { id: number }) => match.id === 2)?.time).toBe("");
});


test("la programación automática para una fecha futura comienza a las 08:00 y no persiste hasta aplicarla", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-auto-future-date";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "Auto programación futura E2E",
      type: "AMERICANO",
      pairCount: 4,
      courts: 2,
      courtNames: ["Cancha Uno", "Cancha Dos"],
      americanoDuration: "20"
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id,
      duration: "20",
      pairs: [
        { id: 1, name: "Pareja Uno" },
        { id: 2, name: "Pareja Dos" },
        { id: 3, name: "Pareja Tres" },
        { id: 4, name: "Pareja Cuatro" }
      ],
      rounds: [
        { round: 1, a: 1, b: 2 },
        { round: 2, a: 3, b: 4 }
      ]
    }));
    localStorage.setItem(`argenpadel-piloto-schedule-${id}`, JSON.stringify([
      {
        id: 1,
        date: "",
        time: "",
        court: 1,
        a: "Pareja Uno",
        b: "Pareja Dos",
        aId: 1,
        bId: 2,
        source: "CLASIFICACION",
        status: "PENDIENTE"
      },
      {
        id: 2,
        date: "",
        time: "",
        court: 1,
        a: "Pareja Tres",
        b: "Pareja Cuatro",
        aId: 3,
        bId: 4,
        source: "CLASIFICACION",
        status: "PENDIENTE"
      }
    ]));
  });

  await page.goto("/mesa");
  await expect(page.locator("#programar-1")).toBeVisible();

  await page.locator('input[type="date"]').first().fill("2026-10-05");
  await page.getByRole("button", { name: "✨ Generar programación sugerida" }).click();

  await expect(page.getByText("Programación sugerida lista")).toBeVisible();

  const beforeApply = await page.evaluate(() => JSON.parse(
    localStorage.getItem("argenpadel-piloto-schedule-e2e-auto-future-date") || "[]"
  ));
  expect(beforeApply).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 1, date: "", time: "" }),
    expect.objectContaining({ id: 2, date: "", time: "" })
  ]));

  await page.getByRole("button", { name: "Aplicar programación" }).click();

  await expect(page.locator('#programar-1 input[type="date"]')).toHaveValue("2026-10-05");
  await expect(page.locator('#programar-1 input[type="time"]')).toHaveValue("08:00");
  await expect(page.locator('#programar-2 input[type="time"]')).toHaveValue("08:00");
  await expect(page.locator('#programar-2 select')).toHaveValue("2");

  const afterApply = await page.evaluate(() => JSON.parse(
    localStorage.getItem("argenpadel-piloto-schedule-e2e-auto-future-date") || "[]"
  ));
  expect(afterApply.find((match: { id: number }) => match.id === 1)).toMatchObject({
    date: "2026-10-05",
    time: "08:00"
  });
  expect(afterApply.find((match: { id: number }) => match.id === 2)).toMatchObject({
    date: "2026-10-05",
    time: "08:00"
  });
});


test("rechaza programar un partido en una fecha y hora que ya pasaron", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-past-schedule";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id, createdAt: id, tournamentName: "Fecha pasada E2E", type: "AMERICANO",
      pairCount: 4, courts: 2, courtNames: ["Cancha Uno", "Cancha Dos"], americanoDuration: "20"
    }));
    localStorage.setItem(`argenpadel-piloto-fixture-${id}`, JSON.stringify({
      tournamentId: id, duration: "20",
      pairs: [{ id: 1, name: "Pareja Uno" }, { id: 2, name: "Pareja Dos" }],
      rounds: [{ round: 1, a: 1, b: 2 }]
    }));
    localStorage.setItem(`argenpadel-piloto-schedule-${id}`, JSON.stringify([{
      id: 1, date: "", time: "", court: 1, a: "Pareja Uno", b: "Pareja Dos",
      aId: 1, bId: 2, source: "CLASIFICACION", status: "PENDIENTE"
    }]));
  });

  await page.goto("/mesa");
  const match = page.locator("#programar-1");
  await expect(match).toBeVisible();
  await match.locator('input[type="date"]').fill("2026-09-29");
  await match.locator('input[type="time"]').fill("23:00");

  await expect(page.locator('div[role="alert"]').filter({ hasText: "ya pasaron" })).toBeVisible();
  await expect(match.locator('input[type="time"]')).toHaveValue("");

  const saved = await page.evaluate(() => JSON.parse(
    localStorage.getItem("argenpadel-piloto-schedule-e2e-past-schedule") || "[]"
  ));
  expect(saved[0]).toMatchObject({ date: "", time: "" });
});
