import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("./page.tsx", import.meta.url), "utf8");

test("public tournament history reads the sanitized archive view", () => {
  assert.match(page, /functions\.invoke\("public-read-models"/);\n  assert.match(page, /kind:\s*"archives"/);\n  assert.doesNotMatch(page, /from\("public_tournament_archives"\)/);
  assert.doesNotMatch(page, /from\("app_shared_state"\)/);
  assert.match(page, /knockout_match_count/);
});

test("cloud history does not request the full private archive JSON", () => {
  assert.doesNotMatch(page, /pilot_tournament_archive_/);
  assert.doesNotMatch(page, /buildArchiveLookupIds/);
});
