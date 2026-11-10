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

test("public court availability is tenant-aware and only publishes free slots", () => {
  const view = sql.split("CREATE VIEW public.public_court_availability")[1]?.split("CREATE VIEW public.public_open_matches")[0] || "";
  assert.match(view, /shared\.organization_id/i);
  assert.match(view, /JOIN public\.organizations/i);
  assert.match(view, /organization\.is_active IS TRUE/i);
  assert.match(view, /slot\.status = 'LIBRE'/i);
  assert.doesNotMatch(view, /RESERVADA/i);
});

test("public open matches are tenant-aware and only expose open matches", () => {
  const view = sql.split("CREATE VIEW public.public_open_matches")[1]?.split("CREATE VIEW public.public_tournament_archives")[0] || "";
  assert.match(view, /shared\.organization_id/i);
  assert.match(view, /JOIN public\.organizations/i);
  assert.match(view, /organization\.is_active IS TRUE/i);
  assert.match(view, /match\.status = 'ABIERTO'/i);
  assert.doesNotMatch(view, /players|phone|email|whatsapp|responsible|payment/i);
});

test("public archives are tenant-aware and remove internal identifiers and private fields", () => {
  const view = sql.split("CREATE VIEW public.public_tournament_archives")[1] || "";
  assert.match(view, /shared\.organization_id/i);
  assert.match(view, /JOIN public\.organizations/i);
  assert.match(view, /organization\.is_active IS TRUE/i);
  assert.match(view, /'name', pair\.value ->> 'name'/i);
  assert.match(view, /'scoreA'[\s\S]*?'scoreB'[\s\S]*?'status'/i);
  assert.doesNotMatch(view, /playerIds|phone|email|whatsapp|paymentMethod|responsible|pair\.value -> 'id'/i);
  assert.doesNotMatch(view, /result\.value -> 'pairA'|result\.value -> 'pairB'/i);
});

test("replacement public views remain closed and never grant shared-state access", () => {
  for (const name of ["public_court_availability", "public_open_matches", "public_tournament_archives"]) {
    assert.match(sql, new RegExp("REVOKE ALL ON public\\." + name + " FROM PUBLIC, anon, authenticated", "i"));
  }
  assert.doesNotMatch(sql, /GRANT\s+SELECT\s+ON\s+public\.app_shared_state/i);
  assert.doesNotMatch(sql, /GRANT\s+SELECT\s+ON\s+public\.public_/i);
});
