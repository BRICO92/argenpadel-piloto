import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Supabase client uses only environment configuration", async () => {
  const source = await readFile("lib/supabase.ts", "utf8");
  assert.match(source, /process\.env\.NEXT_PUBLIC_SUPABASE_URL/);
  assert.match(source, /process\.env\.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(source, /url && key \? createClient\(url, key\) : null/);
  assert.doesNotMatch(source, /https:\/\/[^"']+\.supabase\.co/);
});
