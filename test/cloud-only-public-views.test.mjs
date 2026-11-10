import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("tournament history reads sanitized public archives in cloud mode", async () => {
  const source = await readFile("app/historial-torneos/page.tsx", "utf8");
  assert.match(source, /from\("public_tournament_archives"\)/);
  assert.doesNotMatch(source, /from\("app_shared_state"\)/);
  assert.doesNotMatch(source, /buildArchiveLookupIds|pilot_tournament_archive_/);
});

test("player roster and ranking never fall back to local data when Supabase is enabled", async () => {
  const source = await readFile("app/jugadores/page.tsx", "utf8");
  assert.match(source, /if\(supabase\)\{[\s\S]*?pilot_players[\s\S]*?\}else\{/);
  assert.match(source, /if\(supabase\)\{[\s\S]*?pilot_tournament_state[\s\S]*?\}else\{/);
  assert.match(source, /El estado de jugadores pertenece a otro torneo/);
});

test("court reservations use the sanitized public availability view in Supabase mode", async () => {
  const source = await readFile("app/reservas/page.tsx", "utf8");
  assert.match(source, /useState<Slot\[]>\(supabase\s*\?\s*\[\]\s*:\s*base\)/);
  assert.match(source, /if\s*\(supabase\)[\s\S]*?public_court_availability[\s\S]*?\}\s*else\s*\{/);
  assert.doesNotMatch(source, /from\("app_shared_state"\)/);
  assert.doesNotMatch(source, /if\(!loaded\)/);
});

test("gallery does not display demo or local photos when Supabase is enabled", async () => {
  const source = await readFile("app/galeria/page.tsx", "utf8");
  assert.match(source, /useState<Photo\[]>\(supabase\?\[\]:defaults\)/);
  assert.match(source, /if\(supabase\)\{[\s\S]*?setPhotos\(livePhotos\);[\s\S]*?return;/);
});

test("open matches use a sanitized projection and do not update local cache in cloud mode", async () => {
  const source = await readFile("app/partidos-abiertos/page.tsx", "utf8");
  assert.match(source, /useState<OpenMatch\[]>\(supabase\s*\?\s*\[\]\s*:\s*demo\)/);
  assert.match(source, /from\("public_open_matches"\)/);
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
