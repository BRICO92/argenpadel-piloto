import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("./page.tsx", import.meta.url), "utf8");

test("public open matches read the sanitized projection rather than shared JSON", () => {
  assert.match(page, /functions\.invoke\("public-read-models"/);\n  assert.match(page, /kind:\s*"open_matches"/);\n  assert.doesNotMatch(page, /from\("public_open_matches"\)/);
  assert.doesNotMatch(page, /from\("app_shared_state"\)/);
  assert.match(page, /player_count/);
});

test("public open matches render participant counts without displaying names", () => {
  assert.match(page, /match\.playerCount/);
  assert.match(page, /Jugador anotado/);
  assert.doesNotMatch(page, /<span>\s*\{player\}\s*<\/span>/);
});
