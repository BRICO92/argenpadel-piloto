import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("admin login signs out only the current session", async () => {
  const source = await readFile("app/admin/login/page.tsx", "utf8");
  assert.match(source, /signOut\(\{\s*scope:\s*"local"\s*\}\)/);
  assert.doesNotMatch(source, /signOut\(\);/);
});
