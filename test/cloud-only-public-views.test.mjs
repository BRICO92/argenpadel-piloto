import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("tournament history reads sanitized public archives in cloud mode", async () => {
  const source = await readFile("app/historial-torneos/page.tsx", "utf8");
  assert.match(source, /functions\.invoke\("public-read-models"/);\n  assert.match(source, /kind:\s*"archives"/);\n  assert.doesNotMatch(source, /from\(["']public_tournament_archives["']\)/);
  assert.doesNotMatch(source, /from\("app_shared_state"\)/);
  assert.doesNotMatch(source, /from\\(["']app_shared_state["']\\)/);
});

test("player roster and ranking never expose master contacts or fall back to local data in cloud mode", async () => {
  const source = await readFile("app/jugadores/page.tsx", "utf8");
  assert.match(source, /El plantel maestro puede contener teléfono y correo/);
  assert.match(source, /roster=\[\]/);
  assert.match(source, /functions\.invoke\("public-read-models"/);
  assert.match(source, /kind:\s*"tournament"/);
  assert.doesNotMatch(source, /from\(["']public_active_tournament["']\)|from\(["']public_tournament_state["']\)/);
  assert.doesNotMatch(source, /from\(["']app_shared_state["']\)/);
});

test("court reservations use the sanitized public availability view in Supabase mode", async () => {
  const source = await readFile("app/reservas/page.tsx", "utf8");
  assert.match(source, /useState<Slot\[]>\(supabase\s*\?\s*\[\]\s*:\s*base\)/);
  assert.match(source, /functions\.invoke\("public-read-models"/);
  assert.match(source, /kind:\s*"court_availability"/);
  assert.doesNotMatch(source, /from\(["']public_court_availability["']\)/);
  assert.doesNotMatch(source, /from\("app_shared_state"\)/);
  assert.doesNotMatch(source, /if\(!loaded\)/);
});

test("gallery does not display demo or local photos when Supabase is enabled", async () => {
  const source = await readFile("app/galeria/page.tsx", "utf8");
  assert.match(source, /useState<Photo\[]>\(supabase\?\[\]:defaults\)/);
  assert.match(source, /kind:\s*"organizations"/);
  assert.match(source, /kind:\s*"gallery"/);
  assert.match(source, /setPhotos\(livePhotos\)/);
  assert.doesNotMatch(source, /from\(["']gallery_photos["']\)|from\(["']public_club_info["']\)/);
});

test("open matches use a sanitized projection and do not update local cache in cloud mode", async () => {
  const source = await readFile("app/partidos-abiertos/page.tsx", "utf8");
  assert.match(source, /useState<OpenMatch\[]>\(supabase\s*\?\s*\[\]\s*:\s*demo\)/);
  assert.match(source, /functions\.invoke\("public-read-models"/);
  assert.match(source, /kind:\s*"open_matches"/);
  assert.doesNotMatch(source, /from\(["']public_open_matches["']\)/);
  assert.doesNotMatch(source, /from\("app_shared_state"\)/);
  assert.match(source, /disabled=\{Boolean\(supabase\)\}/);
  assert.match(source, /La inscripción online está temporalmente deshabilitada/);
  assert.doesNotMatch(source, /from\("financial_transactions"\)/);
});

test("Americano never loads local pairs over cloud pairs and saves duration to the cloud", async () => {
  const source = await readFile("app/americano/page.tsx", "utf8");
  assert.match(source, /useEffect\(\(\)=>\{if\(supabase\)return;/);
  assert.match(source, /pilot_pairs/);
  assert.match(source, /persist_app_shared_state_batch/);
  assert.match(source, /\.update\(\{data:next,updated_at:new Date\(\)\.toISOString\(\)\}\)/);
  assert.match(source, /String\(config\.id\|\|config\.createdAt\|\|""\)!==tournamentKey/);
  assert.match(source, /const cfg=supabase\?tournamentConfig/);
});


test("public tournament pages use sanitized views and never query shared JSON directly", async () => {
  for (const path of ["app/torneo/page.tsx","app/mesa-cuadro-final/page.tsx","app/parejas/[id]/page.tsx","app/jugadores/[id]/page.tsx","app/jugadores/page.tsx"]) {
    const source = await readFile(path, "utf8");
    assert.match(source, /functions\.invoke\("public-read-models"/);
    assert.match(source, /kind:\s*"tournament"/);
    assert.doesNotMatch(source, /from\(["']app_shared_state["']\)/, path);
  }
});

test("player history uses sanitized finalized archives in cloud mode", async () => {
  const source = await readFile("app/jugadores/[id]/page.tsx", "utf8");
  assert.match(source, /functions\.invoke\("public-read-models"/);
  assert.match(source, /kind:\s*"archives"/);
  assert.doesNotMatch(source, /from\(["']public_tournament_archives["']\)/);
  assert.doesNotMatch(source, /from\(["']app_shared_state["']\)/);
});

test("gallery uses a public club display projection", async () => {
  const source = await readFile("app/galeria/page.tsx", "utf8");
  assert.match(source, /kind:\s*"gallery"/);
  assert.match(source, /kind:\s*"organizations"/);
  assert.doesNotMatch(source, /from\(["']public_club_info["']\)|from\(["']gallery_photos["']\)/);
  assert.doesNotMatch(source, /readSharedState|from\(["']app_shared_state["']\)/);
});


test("public profiles preserve the tournament selected in the public tournament page", async () => {
  const tournament = await readFile("app/torneo/page.tsx", "utf8");
  const pairProfile = await readFile("app/parejas/[id]/page.tsx", "utf8");
  const playerProfile = await readFile("app/jugadores/[id]/page.tsx", "utf8");
  assert.match(tournament, /parejas\/\$\{pair\.id\}\?tournamentId=/);
  assert.match(tournament, /jugadores\/\$\{player\.id\}\?tournamentId=/);
  assert.match(pairProfile, /get\("tournamentId"\)/);
  assert.match(playerProfile, /get\("tournamentId"\)/);
});

test("cloud player history never merges browser-local archives into shared history", async () => {
  const source = await readFile("app/jugadores/[id]/page.tsx", "utf8");
  assert.match(source, /if\(!supabase\)\{[\s\S]*?localArchives\.push/);
  assert.match(source, /functions\.invoke\("public-read-models"/);\n  assert.match(source, /kind:\s*"archives"/);
});
