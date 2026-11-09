import { readFile } from "node:fs/promises";
import { test } from "node:test";
import assert from "node:assert/strict";

const source = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("/clasificacion redirige al flujo operativo y no muestra la tabla de demostración", async () => {
  const page = await source("./page.tsx");
  assert.ok(page.includes('redirect("/etapa-clasificacion")'));
  assert.doesNotMatch(page, /Juan Pérez|Pedro Gómez|fallback/);
});

test("las pantallas operativas no recuperan fixture ni resultados locales cuando Supabase está habilitado", async () => {
  const [classification, bracket, tournament] = await Promise.all([
    source("../etapa-clasificacion/page.tsx"),
    source("../cuadro/page.tsx"),
    source("../torneo/page.tsx"),
  ]);

  assert.ok(classification.includes("if(!fixture&&!supabase)"));
  assert.ok(classification.includes("if(!results.length&&!supabase)"));
  assert.ok(bracket.includes("!supabase&&storedFixture"));
  assert.ok(bracket.includes("!supabase&&Array.isArray(storedResults)"));
  assert.ok(tournament.includes("if (!state && !supabase)"));
});
