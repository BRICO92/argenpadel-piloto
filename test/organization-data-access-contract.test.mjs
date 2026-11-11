import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const APP_FILES = [
  "../app/admin/canchas/page.tsx",
  "../app/admin/finanzas/page.tsx",
  "../app/nuevo-torneo/page.tsx",
  "../app/etapa-clasificacion/page.tsx",
  "../app/cuadro/page.tsx",
  "../app/mesa/page.tsx",
  "../app/americano/page.tsx",
  "../app/torneo/page.tsx",
  "../app/torneos-guardados/page.tsx",
  "../app/administracion/torneos/page.tsx",
  "../app/reservas/page.tsx",
  "../app/club/page.tsx",
  "../app/live/page.tsx",
];

test("direct shared-state operations always include the verified tenant", async () => {
  for (const path of APP_FILES) {
    const source = await readFile(new URL(path, import.meta.url), "utf8");
    const calls = [...source.matchAll(/\.from\(["']app_shared_state["']\)/g)];
    for (const call of calls) {
      const snippet = source.slice(call.index, call.index + 1800);
      assert.ok(
        /\.eq\(["']organization_id["']\s*,\s*(?:organizationId|selectedOrganizationId)\)/.test(snippet) ||
          /organization_id\s*:\s*organizationId/.test(snippet),
        `${path} has an app_shared_state operation without an organization scope`,
      );
    }
    assert.doesNotMatch(
      source,
      /onConflict\s*:\s*["']state_key["']/,
      `${path} still uses the obsolete global shared-state conflict key`,
    );
  }
});

test("all transactional RPC callers use the tenant-aware signatures", async () => {
  const paths = [
    "../app/nuevo-torneo/page.tsx",
    "../app/etapa-clasificacion/page.tsx",
    "../app/cuadro/page.tsx",
    "../app/mesa/page.tsx",
    "../app/americano/page.tsx",
  ];
  for (const path of paths) {
    const source = await readFile(new URL(path, import.meta.url), "utf8");
    for (const name of ["persist_app_shared_state_batch", "create_tournament_transaction"]) {
      const calls = [...source.matchAll(new RegExp(`\\.rpc\\(["']${name}["']`, "g"))];
      for (const call of calls) {
        const snippet = source.slice(call.index, call.index + 500);
        assert.match(
          snippet,
          /p_organization_id\s*:\s*organizationId/,
          `${path} calls ${name} without the verified organization ID`,
        );
      }
    }
  }
});

test("financial access paths carry organization scope", async () => {
  const courts = await readFile(new URL("../app/admin/canchas/page.tsx", import.meta.url), "utf8");
  const finance = await readFile(new URL("../app/admin/finanzas/page.tsx", import.meta.url), "utf8");
  assert.match(courts, /\.eq\("organization_id",\s*organizationId\)/);
  assert.match(courts, /const scopedRow\s*=\s*\{\.\.\.row,\s*organization_id:\s*organizationId\}/);
  assert.match(finance, /organization_id:\s*organizationId/);
  assert.match(finance, /\.eq\("organization_id",\s*organizationId\)/);
});
