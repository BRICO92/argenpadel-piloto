import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(
  new URL("./20261110040000_tenant_scoped_public_read_models.sql", import.meta.url),
  "utf8",
);

test("legacy global public views are renamed and closed", () => {
  for (const name of ["public_court_availability", "public_open_matches", "public_tournament_archives"]) {
    assert.match(sql, new RegExp("ALTER VIEW public\\." + name + " RENAME TO " + name + "_legacy_unscoped", "i"));
    assert.match(sql, new RegExp("REVOKE ALL ON public\\." + name + "_legacy_unscoped FROM PUBLIC, anon, authenticated", "i"));
  }
});

test("public court availability reads tenant rows directly and only publishes free slots", () => {
  const view = sql.split("CREATE VIEW public.public_court_availability")[1]?.split("CREATE VIEW public.public_open_matches")[0] || "";
  assert.match(view, /FROM public\.app_shared_state AS shared/i);
  assert.match(view, /shared\.organization_id/i);
  assert.match(view, /JOIN public\.organizations/i);
  assert.match(view, /organization\.is_active IS TRUE/i);
  assert.match(view, /slot\.value ->> 'status' = 'LIBRE'/i);
  assert.doesNotMatch(view, /RESERVADA|_legacy_unscoped/i);
});

test("public open matches read tenant rows directly and expose only open matches", () => {
  const view = (sql.split("CREATE VIEW public.public_open_matches")[1]?.split("-- Public history")[0] || "");
  assert.match(view, /FROM public\.app_shared_state AS shared/i);
  assert.match(view, /shared\.organization_id/i);
  assert.match(view, /JOIN public\.organizations/i);
  assert.match(view, /organization\.is_active IS TRUE/i);
  assert.match(view, /open_match\.value ->> 'status' = 'ABIERTO'/i);
  assert.match(view, /jsonb_array_length\(open_match\.value -> 'players'\)/i);
  assert.doesNotMatch(view, /AS players|player_names|phone|email|whatsapp|responsible|payment|_legacy_unscoped/i);
});

test("public archives read tenant rows directly and remove internal IDs and private fields", () => {
  const view = sql.split("CREATE VIEW public.public_tournament_archives")[1] || "";
  assert.match(view, /FROM public\.app_shared_state AS archive/i);
  assert.match(view, /archive\.organization_id/i);
  assert.match(view, /JOIN public\.organizations/i);
  assert.match(view, /organization\.is_active IS TRUE/i);
  assert.match(view, /'name', pair\.value ->> 'name'/i);
  assert.match(view, /'scoreA'[\s\S]*?'scoreB'[\s\S]*?'status'/i);
  assert.doesNotMatch(view, /playerIds|phone|email|whatsapp|paymentMethod|responsible|pair\.value -> 'id'/i);
  assert.doesNotMatch(view, /result\.value -> 'pairA'|result\.value -> 'pairB'/i);
  assert.match(view, /archive\.organization_id/i);
  assert.match(view, /substring\(archive\.state_key[\s\S]*?archive\.data ->> 'id'/i);
});

test("replacement public views remain closed and never grant shared-state access", () => {
  for (const name of ["public_court_availability", "public_open_matches", "public_tournament_archives"]) {
    assert.match(sql, new RegExp("REVOKE ALL ON public\\." + name + " FROM PUBLIC, anon, authenticated", "i"));
  }
  assert.doesNotMatch(sql, /GRANT\s+SELECT\s+ON\s+public\.app_shared_state/i);
  assert.doesNotMatch(sql, /GRANT\s+SELECT\s+ON\s+public\.public_[\s\S]*TO\s+(?:PUBLIC|anon|authenticated)/i);
});

test("legacy view retirement is conditional so clean schemas can migrate", () => {
  for (const name of ["public_court_availability", "public_open_matches", "public_tournament_archives"]) {
    assert.match(sql, new RegExp("c\\.relname = '" + name + "'[\\s\\S]*?EXECUTE 'ALTER VIEW public\\." + name + " RENAME TO " + name + "_legacy_unscoped'", "i"));
  }
});

test("sanitized public read projections are accessible only to the server-side service role", () => {
  assert.match(sql, /REVOKE ALL ON public\.public_court_availability FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /REVOKE ALL ON public\.public_open_matches FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /REVOKE ALL ON public\.public_tournament_archives FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /GRANT SELECT ON public\.public_court_availability,[\s\S]*public\.public_open_matches,[\s\S]*public\.public_tournament_archives\s+TO service_role/i);
});
