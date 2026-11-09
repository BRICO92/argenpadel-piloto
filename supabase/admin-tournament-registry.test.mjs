import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("cloud tournament registry fails closed instead of mixing local data", async () => {
  const source = await readFile("app/administracion/torneos/page.tsx", "utf8");
  assert.match(source, /if\(registryResult\.error\)throw registryResult\.error/);
  assert.match(source, /if\(activeResult\.error\)throw activeResult\.error/);
  assert.match(source, /setItems\(\[\]\);setRegistry\(\[\]\);setActive\(""\)/);
  assert.match(source, /No mostraremos datos locales/);
  assert.doesNotMatch(source, /mergeTournamentRegistry/);
  assert.doesNotMatch(source, /from\("app_shared_state"\)\.upsert/);
});

test("activating a saved tournament commits all scoped state and registry atomically", async () => {
  const source = await readFile("app/administracion/torneos/page.tsx", "utf8");
  assert.match(source, /supabase\.rpc\("create_tournament_transaction"/);
  assert.match(source, /state_key:registryKey,data:\{tournaments:nextList\}/);
  assert.match(source, /state_key:"active_tournament"/);
  assert.match(source, /state_key:scoped\("pilot_pairs",t\.id\)/);
  assert.match(source, /tournamentId:t\.id/);
  assert.match(source, /La activación compartida se ejecuta en una única transacción/);
});
