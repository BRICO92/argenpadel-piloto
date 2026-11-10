import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Supabase client requires an explicit rollout flag and public configuration", async () => {
  const source = await readFile("lib/supabase.ts", "utf8");
  assert.match(source, /process\.env\.NEXT_PUBLIC_SUPABASE_ENABLED === "true"/);
  assert.match(source, /process\.env\.NEXT_PUBLIC_SUPABASE_URL/);
  assert.match(source, /process\.env\.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(source, /enabled && url && key/);
  assert.match(source, /flowType: "pkce"/);
  assert.match(source, /detectSessionInUrl: true/);
  assert.doesNotMatch(source, /service_role|SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(source, /https:\/\/[^"']+\.supabase\.co/);
});
