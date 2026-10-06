import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const page = fs.readFileSync(
  path.join(here, "..", "app", "admin", "operacion-pro", "page.tsx"),
  "utf8",
);

test("admin operation does not display hardcoded open-match activity", () => {
  assert.doesNotMatch(page, /Sábado · rotación recreativa · 8 lugares/);
  assert.match(page, /openMatches\.length\?"Partido abierto":"Sin partidos abiertos"/);
  assert.match(page, /openMatches\[0\]\.date/);
  assert.match(page, /openMatches\[0\]\.openSpots/);
});
