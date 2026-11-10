import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(
  new URL("./20261110010000_public_safe_read_models.sql", import.meta.url),
  "utf8",
);

test("public court availability exposes only scheduling fields", () => {
  assert.match(sql, /CREATE OR REPLACE VIEW public\.public_court_availability[\s\S]*?security_invoker\s*=\s*false/i);
  assert.match(sql, /shared\.state_key\s*=\s*'court_slots'/i);
  assert.match(sql, /slot\.value\s*->>\s*'status'\s+IN\s*\('LIBRE',\s*'RESERVADA'\)/i);
  const view = sql.split("CREATE OR REPLACE VIEW public.public_open_matches")[0];
  const projection = view.match(/SELECT([\\s\\S]*?)FROM public\\.app_shared_state/i)?.[1] || "";
  assert.doesNotMatch(projection, /->>\\s*'(?:name|surname|phone|email|paymentMethod|responsible)'|\\bAS\\s+(?:name|surname|phone|email|payment_method|responsible)\\b/i);
});

test("public open matches returns counts, never participant names or contact data", () => {
  const view = sql.split("CREATE OR REPLACE VIEW public.public_open_matches")[1].split("CREATE OR REPLACE VIEW public.public_tournament_archives")[0];
  assert.match(view, /player_count/i);
  assert.match(view, /jsonb_array_length\(open_match\.value\s*->\s*'players'\)/i);
  assert.match(view, /open_match\.value\s*->>\s*'status'\s+IN\s*\('ABIERTO',\s*'COMPLETO'\)/i);
  assert.doesNotMatch(view, /AS\s+players\b|phone|email|paymentMethod|responsible/i);
});

test("public tournament archives expose sports history through an explicit allowlist", () => {
  const view = sql.split("CREATE OR REPLACE VIEW public.public_tournament_archives")[1];
  assert.ok(view);
  for (const field of ["id", "name", "finalized_at", "config", "champion", "fixture", "results", "knockout_match_count"]) {
    assert.match(view, new RegExp("AS\\s+" + field + "\\b", "i"));
  }
  assert.match(view, /pilot_tournament_archive_/);
  assert.match(view, /upper\(COALESCE\(archive\.data\s*->>\s*'phase'/i);
  assert.doesNotMatch(view, /phone|email|whatsapp|paymentMethod|responsible|contact/i);
});

test("public views are readable without granting direct shared-state table access", () => {
  assert.match(sql, /GRANT SELECT ON public\.public_court_availability TO anon, authenticated/i);
  assert.match(sql, /GRANT SELECT ON public\.public_open_matches TO anon, authenticated/i);
  assert.match(sql, /GRANT SELECT ON public\.public_tournament_archives TO anon, authenticated/i);
  assert.doesNotMatch(sql, /GRANT\s+SELECT\s+ON\s+public\.app_shared_state/i);
  assert.doesNotMatch(sql, /REVOKE|DROP TABLE|TRUNCATE/i);
});


test("public tournament registry and active pointer expose only allowlisted metadata", () => {
  const registry = sql.split("CREATE OR REPLACE VIEW public.public_tournament_registry")[1]?.split("CREATE OR REPLACE VIEW public.public_active_tournament")[0] || "";
  const active = sql.split("CREATE OR REPLACE VIEW public.public_active_tournament")[1]?.split("CREATE OR REPLACE VIEW public.public_club_info")[0] || "";
  assert.match(registry, /jsonb_array_elements/i);
  assert.match(registry, /'tournamentName'[\\s\\S]*?'clubName'[\\s\\S]*?'category'/i);
  assert.doesNotMatch(registry, /whatsapp|phone|email|prize|payment|contact|courtNames/i);
  assert.match(active, /AS\\s+tournament_id/i);
  assert.doesNotMatch(active, /SELECT[\\s\\S]*?data\\s+AS\\s+data/i);
});

test("public tournament state projects sports fields and strips private participant data", () => {
  const state = sql.split("CREATE OR REPLACE VIEW public.public_tournament_state")[1] || "";
  assert.match(state, /jsonb_build_object\\(\\s*'pairs'/i);
  assert.match(state, /AS\\s+results\\b/i);
  assert.match(state, /AS\\s+schedule\\b/i);
  assert.match(state, /'rounds'/i);
  assert.match(state, /'pairA'[\\s\\S]*?'scoreA'[\\s\\S]*?'status'/i);
  assert.match(state, /'aId'[\\s\\S]*?'bId'[\\s\\S]*?'court'/i);
  assert.doesNotMatch(state, /->>\\s*'(?:phone|email|whatsapp|surname|paymentMethod|responsible|contact)'/i);
  assert.match(sql, /GRANT SELECT ON public\\.public_tournament_state TO anon, authenticated/i);
  assert.match(sql, /GRANT SELECT ON public\\.public_tournament_registry TO anon, authenticated/i);
});

test("public club projection exposes only its display name", () => {
  const club = sql.split("CREATE OR REPLACE VIEW public.public_club_info")[1]?.split("CREATE OR REPLACE VIEW public.public_tournament_state")[0] || "";
  assert.match(club, /data.*'name'/i);
  assert.doesNotMatch(club, /phone|email|whatsapp|address|contact/i);
});
