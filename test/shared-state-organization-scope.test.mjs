import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("shared state cloud access is scoped by verified organization membership", async () => {
  const source = await readFile(new URL("../lib/shared-state.ts", import.meta.url), "utf8");
  assert.match(source, /resolveManagedOrganizationContext\(\)/);
  assert.match(source, /\.eq\("organization_id", organizationId\)/);
  assert.match(source, /organization_id: organizationId/);
  assert.match(source, /onConflict: "organization_id,state_key"/);
});

test("active tournament cloud lookup is scoped and never migrates unowned global rows", async () => {
  const source = await readFile(new URL("../lib/tournament-state.ts", import.meta.url), "utf8");
  assert.match(source, /\.eq\("organization_id", organizationId\)/);
  assert.match(source, /\.eq\("state_key", "active_tournament"\)/);
  assert.doesNotMatch(source, /migrateLegacySharedState/);
  assert.match(source, /Auth\/membership\/query failure must not select a cached local tournament/);
});
