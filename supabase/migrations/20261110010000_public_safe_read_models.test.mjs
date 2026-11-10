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
  const projection = view.match(/SELECT([\s\S]*?)FROM public\.app_shared_state/i)?.[1] || "";
  assert.doesNotMatch(projection, /->>\s*'(?:name|surname|phone|email|paymentMethod|responsible)'|\bAS\s+(?:name|surname|phone|email|payment_method|responsible)\b/i);
});

test("public open matches returns bounded counts, never participant names or contact data", () => {
  const view = sql.split("CREATE OR REPLACE VIEW public.public_open_matches")[1].split("CREATE OR REPLACE VIEW public.public_tournament_archives")[0];
  assert.match(view, /player_count/i);
  assert.match(view, /jsonb_array_length\(open_match\.value\s*->\s*'players'\)/i);
  assert.match(view, /open_match\.value\s*->>\s*'status'\s+IN\s*\('ABIERTO',\s*'COMPLETO'\)/i);
  assert.match(view, /COALESCE\(open_match\.value\s*->>\s*'spots',\s*''\)\s*~\s*'\^\[0-9\]\{1,2\}\$'/i);
  assert.match(view, /LEAST\(\(open_match\.value\s*->>\s*'spots'\)::integer,\s*4\)/i);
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

test("unscoped public projections remain inaccessible until tenant-aware views exist", () => {
  for (const view of ["public_court_availability", "public_open_matches", "public_tournament_archives", "public_tournament_registry", "public_active_tournament", "public_club_info", "public_tournament_state"]) {
    assert.match(sql, new RegExp("REVOKE ALL ON public\\." + view + " FROM PUBLIC, anon, authenticated", "i"));
  }
  assert.doesNotMatch(sql, /GRANT\s+SELECT\s+ON\s+public\.app_shared_state/i);
  assert.doesNotMatch(sql, /GRANT\s+SELECT\s+ON\s+public\.public_(?:court_availability|open_matches|tournament_archives|tournament_registry|active_tournament|club_info|tournament_state)/i);
});

test("public tournament registry and active pointer expose only allowlisted metadata", () => {
  const registry = sql.split("CREATE OR REPLACE VIEW public.public_tournament_registry")[1]?.split("CREATE OR REPLACE VIEW public.public_active_tournament")[0] || "";
  const active = sql.split("CREATE OR REPLACE VIEW public.public_active_tournament")[1]?.split("CREATE OR REPLACE VIEW public.public_club_info")[0] || "";
  assert.match(registry, /jsonb_array_elements/i);
  assert.match(registry, /'tournamentName'[\s\S]*?'clubName'[\s\S]*?'category'/i);
  assert.doesNotMatch(registry, /whatsapp|phone|email|prize|payment|contact|courtNames/i);
  assert.match(active, /AS\s+tournament_id/i);
  assert.doesNotMatch(active, /SELECT[\s\S]*?data\s+AS\s+data/i);
  assert.match(registry, /COALESCE\(tournament\.value\s*->>\s*'courts',\s*''\)\s*~\s*'\^\[0-9\]\{1,2\}\$'/i);
  assert.match(registry, /LEAST\(\(tournament\.value\s*->>\s*'courts'\)::integer,\s*32\)/i);
});

test("public tournament state projects sports fields and strips private participant data", () => {
  const state = sql.split("CREATE OR REPLACE VIEW public.public_tournament_state")[1] || "";
  assert.match(state, /jsonb_build_object\(\s*'pairs'/i);
  assert.match(state, /AS\s+results\b/i);
  assert.match(state, /AS\s+schedule\b/i);
  assert.match(state, /'rounds'/i);
  assert.match(state, /'pairA'[\s\S]*?'scoreA'[\s\S]*?'status'/i);
  assert.match(state, /'court', schedule_item\.value/i);
  assert.match(state, /'aId'[\s\S]*?'bId'/i);
  assert.doesNotMatch(state, /->>\s*'(?:phone|email|whatsapp|surname|paymentMethod|responsible|contact)'/i);
  assert.match(sql, /REVOKE ALL ON public\.public_tournament_state FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /REVOKE ALL ON public\.public_tournament_registry FROM PUBLIC, anon, authenticated/i);
});

test("public club projection exposes only its display name", () => {
  const club = sql.split("CREATE OR REPLACE VIEW public.public_club_info")[1]?.split("CREATE OR REPLACE VIEW public.public_tournament_state")[0] || "";
  assert.match(club, /data.*'name'/i);
  assert.doesNotMatch(club, /phone|email|whatsapp|address|contact/i);
});

test("public view SQL has complete numeric guards and no unterminated regex literals", () => {
  assert.doesNotMatch(sql, /~\s*'[^'\n]*$/m);
  assert.match(sql, /spots',\s*''\)\s*~\s*'\^\[0-9\]\{1,2\}\$'/);
  assert.match(sql, /courts',\s*''\)\s*~\s*'\^\[0-9\]\{1,2\}\$'/);
});


test("nested public player and winner JSON is reduced to ID and display name", () => {
  assert.equal((sql.match(/'a', CASE[\s\S]*?jsonb_build_object\('id', pair\.value -> 'a' -> 'id', 'name', pair\.value -> 'a' ->> 'name'\)/g) || []).length, 2);
  assert.equal((sql.match(/'b', CASE[\s\S]*?jsonb_build_object\('id', pair\.value -> 'b' -> 'id', 'name', pair\.value -> 'b' ->> 'name'\)/g) || []).length, 2);
  assert.doesNotMatch(sql, /shared\.data -> 'tournament' -> 'club'/);
  assert.match(sql, /'winner', CASE[\s\S]*?jsonb_build_object\('id', knockout_item\.value -> 'winner' -> 'id', 'name', knockout_item\.value -> 'winner' ->> 'name'\)/);
});
