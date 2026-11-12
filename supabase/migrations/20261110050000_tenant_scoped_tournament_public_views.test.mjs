import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(
  new URL("./20261110050000_tenant_scoped_tournament_public_views.sql", import.meta.url),
  "utf8",
);
const publicRoute = await readFile(
  new URL("../../app/torneo/page.tsx", import.meta.url),
  "utf8",
);

test("legacy registry and state views are renamed and inaccessible", () => {
  for (const name of ["public_tournament_registry", "public_tournament_state"]) {
    assert.match(sql, new RegExp("ALTER VIEW public\\." + name + " RENAME TO " + name + "_legacy_unscoped", "i"));
    assert.match(sql, new RegExp("REVOKE ALL ON public\\." + name + "_legacy_unscoped FROM PUBLIC, anon, authenticated", "i"));
  }
});

test("public tournament registry is tenant-aware and excludes configuration drafts", () => {
  const view = sql.split("CREATE VIEW public.public_tournament_registry")[1]?.split("CREATE VIEW public.public_tournament_state")[0] || "";
  assert.match(view, /registry\.organization_id/i);
  assert.match(view, /organization\.slug AS organization_slug/i);
  assert.match(view, /JOIN public\.organizations/i);
  assert.match(view, /organization\.is_active IS TRUE/i);
  assert.match(view, /'EN CURSO', 'CLASIFICACION', 'CUADRO', 'FINALIZADO'/i);
  assert.doesNotMatch(view, /whatsapp|phone|email|prize|antiFraud|password/i);
});

test("public tournament state is tenant-aware and projects only public sports fields", () => {
  const view = sql.split("CREATE VIEW public.public_tournament_state")[1] || "";
  assert.match(view, /shared\.organization_id/i);
  assert.match(view, /organization\.slug AS organization_slug/i);
  assert.match(view, /JOIN public\.organizations/i);
  assert.match(view, /organization\.is_active IS TRUE/i);
  assert.match(view, /'pairA'[\s\S]*?'pairB'[\s\S]*?'scoreA'[\s\S]*?'scoreB'/i);
  assert.match(view, /'a', schedule_item\.value ->> 'a'/i);
  assert.doesNotMatch(view, /playerIds|aId|bId|phone|email|whatsapp|payment|contact|service_role/i);
  assert.match(view, /substring\(shared\.state_key[\s\S]*?shared\.data ->> 'tournamentId'/i);
  assert.match(view, /'champion'[\s\S]*?'name'/i);
});

test("legacy active-tournament and club-info views remain closed", () => {
  assert.match(sql, /REVOKE ALL ON public\.public_active_tournament FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /REVOKE ALL ON public\.public_club_info FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /REVOKE ALL ON public\.public_tournament_registry FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /REVOKE ALL ON public\.public_tournament_state FROM PUBLIC, anon, authenticated/i);
  assert.doesNotMatch(sql, /GRANT\s+SELECT\s+ON\s+public\.app_shared_state/i);
  assert.doesNotMatch(sql, /GRANT\s+SELECT\s+ON\s+public\.public_[\s\S]*TO\s+(?:PUBLIC|anon|authenticated)/i);
});
test("public tournament route requires explicit tenant-bound links", () => {
  assert.match(publicRoute, /get\("tournamentId"\)/);
  assert.match(publicRoute, /setSelectionRequired\(true\)/);
  assert.doesNotMatch(publicRoute, /from\("public_active_tournament"\)/);
  assert.match(publicRoute, /select\("organization_id,organization_slug,organization_name,id,name/);
  assert.match(publicRoute, /get\("organizationSlug"\)/);
  assert.match(publicRoute, /eq\("organization_slug", selectedOrganizationSlug\)/);
  assert.match(publicRoute, /searchParams\.set\("organizationSlug"/);
  assert.match(publicRoute, /stateQuery = stateQuery\.eq\("organization_id", selectedOrganizationId\)/);
  assert.match(publicRoute, /searchParams\.set\("organizationId", liveTournament\.organizationId\)/);
});

test("legacy tournament view retirement tolerates clean schemas", () => {
  for (const name of ["public_tournament_registry", "public_tournament_state"]) {
    assert.match(sql, new RegExp("c\\.relname = '" + name + "'[\\s\\S]*?EXECUTE 'ALTER VIEW public\\." + name + " RENAME TO " + name + "_legacy_unscoped'", "i"));
  }
  assert.match(sql, /to_regclass\('public\.public_active_tournament'\) IS NOT NULL/i);
  assert.match(sql, /to_regclass\('public\.public_club_info'\) IS NOT NULL/i);
});

test("tournament projections remain closed to API roles and are granted only to service_role", () => {
  assert.match(sql, /REVOKE ALL ON public\.public_tournament_registry FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /REVOKE ALL ON public\.public_tournament_state FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /GRANT SELECT ON public\.public_tournament_registry,[\s\S]*public\.public_tournament_state TO service_role/i);
});
