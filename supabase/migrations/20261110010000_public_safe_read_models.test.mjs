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
  assert.doesNotMatch(view, /name|surname|phone|email|paymentMethod|responsible/i);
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
