import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("new tournament creation merges the local cache first and shared registry last", async () => {
  const source = await readFile("app/nuevo-torneo/page.tsx", "utf8");
  assert.match(source, /mergeTournamentRegistry\(registry,registryRow\.data\.tournaments\)/);
  assert.match(source, /import \{ mergeTournamentRegistry \} from "\.\.\/\.\.\/lib\/tournament-registry\.mjs"/);
});
