import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
async function app(path) {
  return readFile(new URL(path, root), "utf8");
}

test("open matches page reads only through the public read endpoint", async () => {
  const source = await app("app/partidos-abiertos/page.tsx");
  assert.match(source, /functions\.invoke\("public-read-models"/);
  assert.match(source, /kind:\s*"open_matches"/);
  assert.doesNotMatch(source, /from\(["']public_open_matches["']\)/);
});

test("gallery page selects a club before loading tenant photos", async () => {
  const source = await app("app/galeria/page.tsx");
  assert.match(source, /kind:\s*"organizations"/);
  assert.match(source, /kind:\s*"gallery"/);
  assert.match(source, /organizationSlug/);
  assert.doesNotMatch(source, /from\(["']public_club_info["']\)|from\(["']gallery_photos["']\)/);
});

test("public tournament, pair and player pages use the allowlisted public read endpoint", async () => {
  const tournament = await app("app/torneo/page.tsx");
  const pair = await app("app/parejas/[id]/page.tsx");
  const player = await app("app/jugadores/[id]/page.tsx");
  const roster = await app("app/jugadores/page.tsx");
  for (const source of [tournament, pair, player, roster]) {
    assert.match(source, /functions\.invoke\("public-read-models"/);
    assert.doesNotMatch(source, /from\(["']public_tournament_state["']\)|from\(["']public_active_tournament["']\)/);
  }
  assert.doesNotMatch(tournament, /from\(["']public_tournament_registry["']\)/);
  assert.doesNotMatch(player, /from\(["']public_tournament_archives["']\)/);
});

test("court availability and final-court pages do not query protected views directly", async () => {
  const reservations = await app("app/reservas/page.tsx");
  const finalCourt = await app("app/mesa-cuadro-final/page.tsx");
  assert.match(reservations, /kind:\s*"court_availability"/);
  assert.doesNotMatch(reservations, /from\(["']public_court_availability["']\)/);
  assert.match(finalCourt, /kind:\s*"tournament"/);
  assert.doesNotMatch(finalCourt, /from\(["']public_tournament_state["']\)|from\(["']public_active_tournament["']\)/);
});

test("public tournament archive page selects one club and uses the read endpoint", async () => {
  const history = await app("app/historial-torneos/page.tsx");
  assert.match(history, /kind:\s*"organizations"/);
  assert.match(history, /kind:\s*"archives"/);
  assert.doesNotMatch(history, /from\(["']public_tournament_archives["']\)/);
});

test("public profile links preserve the selected tenant and tournament", async () => {
  const tournament = await app("app/torneo/page.tsx");
  const pair = await app("app/parejas/[id]/page.tsx");
  assert.match(tournament, /organizationSlug=\$\{encodeURIComponent\(String\(liveTournament\.organizationSlug/);
  assert.match(pair, /window\.location\.search/);
});
