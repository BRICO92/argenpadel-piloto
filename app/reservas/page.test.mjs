import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("./page.tsx", import.meta.url), "utf8");

test("public reservations read only the sanitized court availability view", () => {
  assert.match(page, /functions\.invoke\("public-read-models"/);\n  assert.match(page, /kind:\s*"court_availability"/);\n  assert.doesNotMatch(page, /from\("public_court_availability"\)/);
  assert.doesNotMatch(page, /from\("app_shared_state"\)/);
  assert.match(page, /Horario ocupado/);
  assert.doesNotMatch(page, /slot\.name|slot\.surname|name\?:|surname\?:/i);
});
