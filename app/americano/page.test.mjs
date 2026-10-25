import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Americano does not persist a started tournament locally before shared writes succeed", async () => {
  const source = await readFile("app/americano/page.tsx", "utf8");
  const cloudWrite = source.indexOf('supabase.from("app_shared_state").upsert({state_key:tournamentSharedKey("pilot_fixture")');
  const failureGuard = source.indexOf("if(failed?.error)");
  const localFixtureWrite = source.indexOf('localStorage.setItem(tournamentLocalKey("argenpadel-piloto-fixture")');
  const localResultsWrite = source.indexOf('localStorage.setItem(tournamentLocalKey("argenpadel-piloto-results")');
  const localStateWrite = source.indexOf('localStorage.setItem(tournamentLocalKey("argenpadel-piloto-tournament-state")');
  assert.ok(cloudWrite >= 0, "shared-state write must exist");
  assert.ok(failureGuard > cloudWrite, "cloud failure must be checked after writes");
  assert.ok(localFixtureWrite > failureGuard, "fixture must not be saved before cloud success");
  assert.ok(localResultsWrite > failureGuard, "results must not be saved before cloud success");
  assert.ok(localStateWrite > failureGuard, "tournament state must not be saved before cloud success");
  const cloudBlockEnd = source.indexOf('}}}localStorage.setItem(tournamentLocalKey("argenpadel-piloto-fixture")');
  assert.ok(cloudBlockEnd >= 0, "local fallback writes must run after the optional cloud block, including when Supabase is disabled");
});
