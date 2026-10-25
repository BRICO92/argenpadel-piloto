import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Americano does not persist a started tournament locally before shared writes succeed", async () => {
  const source = await readFile("app/americano/page.tsx", "utf8");
  const cloudWrite = source.indexOf('supabase.from("app_shared_state").upsert({state_key:tournamentSharedKey("pilot_fixture")');
  const failureGuard = source.indexOf("if(failed?.error)");
  const persistCall = source.indexOf("persistLocal();");
  assert.ok(cloudWrite >= 0, "shared-state write must exist");
  assert.ok(failureGuard > cloudWrite, "cloud failure must be checked after writes");
  assert.ok(persistCall > failureGuard, "local state must persist only after cloud writes succeed");
  assert.ok(source.includes("}}}else{persistLocal();}window.location.href"), "local-only pilot mode must keep its fallback outside the cloud branch");
  assert.match(source, /const persistLocal=\(\)=>\{[\s\S]*?argenpadel-piloto-fixture[\s\S]*?argenpadel-piloto-results[\s\S]*?argenpadel-piloto-tournament-state/);
});
