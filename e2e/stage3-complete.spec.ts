import { expect, test } from "@playwright/test";

test("Stage 3: circuito completo del torneo conserva aislamiento, resultados, cuadro, campeón y archivo", async ({ page }) => {
  const id = "e2e-stage3-complete";
  const otherId = "e2e-stage3-other";
  const pairs = [
    { id: 1, a: 101, b: 102, name: "Pareja Uno" },
    { id: 2, a: 201, b: 202, name: "Pareja Dos" },
    { id: 3, a: 301, b: 302, name: "Pareja Tres" },
    { id: 4, a: 401, b: 402, name: "Pareja Cuatro" }
  ];
  const fixture = {
    tournamentId: id,
    duration: "20",
    pairs,
    rounds: [
      { round: 1, a: 1, b: 2 },
      { round: 1, a: 3, b: 4 },
      { round: 2, a: 1, b: 3 },
      { round: 2, a: 2, b: 4 }
    ]
  };
  const config = {
    id,
    createdAt: "2026-10-01",
    tournamentName: "Stage 3 E2E",
    type: "AMERICANO",
    category: "6ta",
    pairCount: 4,
    courts: 2
  };
  const otherState = {
    tournamentId: otherId,
    phase: "CLASIFICACION",
    fixture: { tournamentId: otherId, pairs: [{ id: 11, name: "Otro Torneo Uno" }, { id: 12, name: "Otro Torneo Dos" }], rounds: [] },
    results: [{ id: 99, stage: 1, pairA: 11, pairB: 12, scoreA: 6, scoreB: 1, status: "FINALIZADO" }]
  };

  await page.addInitScript(({ config, fixture, otherId, otherState }) => {
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify(config));
    localStorage.setItem("argenpadel-tournament-registry", JSON.stringify([
      { id: config.id, name: config.tournamentName, type: config.type, phase: "CLASIFICACION", config, snapshot: {
        pilot_tournament_state: { tournamentId: config.id, phase: "CLASIFICACION", results: [] }
      }},
      { id: otherId, name: "Otro torneo", type: "AMERICANO", phase: "CLASIFICACION", config: { id: otherId, tournamentName: "Otro torneo", type: "AMERICANO" }, snapshot: { pilot_tournament_state: otherState } }
    ]));
    localStorage.setItem("argenpadel-piloto-fixture-" + config.id, JSON.stringify(fixture));
    localStorage.setItem("argenpadel-piloto-results-" + config.id, JSON.stringify([]));
    localStorage.setItem("argenpadel-piloto-schedule-" + config.id, JSON.stringify([]));
    localStorage.setItem("argenpadel-piloto-tournament-state-" + config.id, JSON.stringify({
      tournamentId: config.id, phase: "CLASIFICACION", version: 1, fixture, results: [], schedule: []
    }));
    localStorage.setItem("argenpadel-piloto-tournament-state-" + otherId, JSON.stringify(otherState));
  }, { config, fixture, otherId, otherState });

  await page.goto("/etapa-clasificacion");
  await expect(page.getByText("Pareja Uno", { exact: true }).first()).toBeVisible();

  const finishCurrent = async (scoreA = 6, scoreB = 4) => {
    await page.getByLabel("Games pareja A").fill(String(scoreA));
    await page.getByLabel("Games pareja B").fill(String(scoreB));
    await page.getByRole("button", { name: "FINALIZAR PARTIDO" }).click();
  };

  // Clasificación: todos los partidos se registran por la UI y alimentan la tabla.
  await finishCurrent(6, 4);
  await finishCurrent(6, 3);
  await finishCurrent(6, 2);
  await finishCurrent(6, 1);

  await expect(page.getByText("Clasificación cerrada · sigue el cuadro final")).toBeVisible();

  const afterClassification = await page.evaluate((id) => JSON.parse(
    localStorage.getItem("argenpadel-piloto-tournament-state-" + id) || "null"
  ), id);
  expect(afterClassification.phase).toBe("CUADRO");
  expect(afterClassification.results).toHaveLength(4);
  expect(afterClassification.knockout?.rounds?.[0]).toHaveLength(2);

  // Mesa: los cruces del cuadro aparecen en la agenda y pueden programarse sin tocar resultados.
  await page.goto("/mesa");
  await expect(page.getByText("RESULTADOS DEL CUADRO ELIMINATORIO")).toBeVisible();
  const firstKnockout = page.locator("#programar-100102");
  await expect(firstKnockout).toBeVisible();
  const scheduleBefore = await page.evaluate((id) => JSON.parse(
    localStorage.getItem("argenpadel-piloto-schedule-" + id) || "[]"
  ), id);
  const knockoutScheduleBefore = scheduleBefore.find((m: { source?: string; id: number }) => m.id === 100102);
  expect(knockoutScheduleBefore?.source).toBe("CUADRO");

  await firstKnockout.getByLabel("FECHA").fill("2026-10-02");
  await firstKnockout.getByLabel("HORA").fill("10:00");
  await firstKnockout.getByLabel("CANCHA").selectOption("1");
  await expect.poll(() => page.evaluate((id) => {
    const rows = JSON.parse(localStorage.getItem("argenpadel-piloto-schedule-" + id) || "[]");
    return rows.find((m: { id: number }) => m.id === 100102)?.time || "";
  }, id)).toBe("10:00");

  const afterSchedule = await page.evaluate((id) => JSON.parse(
    localStorage.getItem("argenpadel-piloto-tournament-state-" + id) || "null"
  ), id);
  expect(afterSchedule.results).toHaveLength(4);
  expect(afterSchedule.phase).toBe("CUADRO");

  // Cuadro: semifinales, final y campeón se resuelven por la UI.
  await page.goto("/cuadro");
  const enterScore = async (match: ReturnType<typeof page.locator>) => {
    for (let i = 0; i < 6; i++) await match.getByRole("button", { name: "game" }).nth(0).click();
    for (let i = 0; i < 4; i++) await match.getByRole("button", { name: "game" }).nth(1).click();
    await match.getByRole("button", { name: "Confirmar resultado" }).click();
  };

  const semifinal1 = page.locator("#match-0-0");
  const semifinal2 = page.locator("#match-0-1");
  await expect(semifinal1).toBeVisible();
  await enterScore(semifinal1);
  await enterScore(semifinal2);
  const finalMatch = page.locator("#match-1-0");
  await expect(finalMatch).toBeVisible();
  await enterScore(finalMatch);

  await expect(page.getByText("TORNEO FINALIZADO", { exact: true })).toBeVisible();
  await expect(page.getByText("CAMPEÓN", { exact: true })).toBeVisible();

  const finalState = await page.evaluate(({ id, otherId }) => ({
    state: JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-" + id) || "null"),
    archive: JSON.parse(localStorage.getItem("argenpadel-piloto-archive-" + id) || "null"),
    history: JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-history") || "[]"),
    otherState: JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-" + otherId) || "null"),
    registry: JSON.parse(localStorage.getItem("argenpadel-tournament-registry") || "[]")
  }), { id, otherId });

  expect(finalState.state.phase).toBe("FINALIZADO");
  expect(finalState.state.knockout.closed).toBe(true);
  expect(finalState.state.knockout.champion?.id).toBe(1);
  expect(finalState.archive?.phase).toBe("FINALIZADO");
  expect(finalState.archive?.champion?.id).toBe(1);
  expect(finalState.history.filter((item: { id: string }) => item.id === id)).toHaveLength(1);
  expect(finalState.otherState.tournamentId).toBe(otherId);
  expect(finalState.otherState.results[0].scoreA).toBe(6);
  expect(finalState.registry.find((item: { id: string }) => item.id === otherId)?.snapshot.pilot_tournament_state.results[0].scoreB).toBe(1);

  // Recarga: finalización, archivo y solo lectura sobreviven al ciclo completo.
  await page.reload();
  await expect(page.getByText("TORNEO FINALIZADO", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar resultado" })).toHaveCount(0);

  const historyAfterReload = await page.evaluate((id) => JSON.parse(
    localStorage.getItem("argenpadel-piloto-tournament-history") || "[]"
  ), id);
  expect(historyAfterReload.filter((item: { id: string }) => item.id === id)).toHaveLength(1);

  // Historial y ficha individual consumen el archivo finalizado.
  await page.goto("/historial-torneos");
  await expect(page.getByText("Stage 3 E2E", { exact: true })).toBeVisible();

  await page.goto("/jugadores/1-0");
  await expect(page.getByText("PADELIQ", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Stage 3 E2E", { exact: true })).toBeVisible();
});
