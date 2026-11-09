import { readFile } from "node:fs/promises";
import { test } from "node:test";
import assert from "node:assert/strict";

test("/clasificacion redirige al flujo operativo y no muestra la tabla de demostración", async () => {
  const source = await readFile(new URL("./page.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('redirect("/etapa-clasificacion")'));
  assert.doesNotMatch(source, /Juan Pérez|Pedro Gómez|fallback/);
});
