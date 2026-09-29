import { expect, test } from "@playwright/test";

test("crear un torneo Americano persiste la configuración y abre participantes", async ({ page }) => {
  page.on("dialog", dialog => dialog.accept());
  await page.goto("/nuevo-torneo");

  await page.getByPlaceholder("Nombre del torneo").fill("Americano E2E · Jornada");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(/\/vinculacion$/);

  const persisted = await page.evaluate(() => ({
    config: JSON.parse(localStorage.getItem("argenpadel-pilot-config") || "null"),
    registry: JSON.parse(localStorage.getItem("argenpadel-tournament-registry") || "[]")
  }));

  expect(persisted.config).not.toBeNull();
  expect(persisted.config.id).toBeTruthy();
  expect(persisted.config.tournamentName).toBe("Americano E2E · Jornada");
  expect(persisted.config.type).toBe("AMERICANO");
  expect(persisted.config.pairCount).toBe(4);
  expect(persisted.config.courts).toBe(4);
  expect(persisted.registry.some((item: { id: string }) => item.id === persisted.config.id)).toBe(true);
});


test("generar fixture Americano crea todos los cruces y persiste el estado por torneo", async ({ page }) => {
  await page.addInitScript(() => {
    const id = "e2e-fixture-americano";
    localStorage.setItem("argenpadel-pilot-config", JSON.stringify({
      id,
      createdAt: id,
      tournamentName: "Fixture E2E",
      type: "AMERICANO",
      pairCount: 4,
      americanoDuration: "20",
      courts: 4,
      courtNames: ["Cancha 1", "Cancha 2", "Cancha 3", "Cancha 4"]
    }));
    localStorage.setItem(`argenpadel-piloto-pairs-${id}`, JSON.stringify({
      pairs: [[1, 2], [3, 4], [5, 6], [7, 8]],
      paid: [1, 2, 3, 4, 5, 6, 7, 8],
      pairColors: {}
    }));
    localStorage.setItem("argenpadel-piloto-players", JSON.stringify([
      { id: 1, name: "Jugador 1" }, { id: 2, name: "Jugador 2" },
      { id: 3, name: "Jugador 3" }, { id: 4, name: "Jugador 4" },
      { id: 5, name: "Jugador 5" }, { id: 6, name: "Jugador 6" },
      { id: 7, name: "Jugador 7" }, { id: 8, name: "Jugador 8" }
    ]));
  });

  await page.goto("/americano");
  await expect(page.getByRole("button", { name: /Generar fixture y empezar/ })).toBeEnabled();
  await page.getByRole("button", { name: /Generar fixture y empezar/ }).click();
  await expect(page).toHaveURL(/\/etapa-clasificacion$/);

  const persisted = await page.evaluate(() => ({
    fixture: JSON.parse(localStorage.getItem("argenpadel-piloto-fixture-e2e-fixture-americano") || "null"),
    state: JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state-e2e-fixture-americano") || "null")
  }));

  expect(persisted.fixture).not.toBeNull();
  expect(persisted.fixture.rounds).toHaveLength(6);
  expect(persisted.fixture.pairs).toHaveLength(4);
  expect(persisted.state.tournamentId).toBe("e2e-fixture-americano");
  expect(persisted.state.phase).toBe("CLASIFICACION");
});
