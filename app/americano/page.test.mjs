import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Americano writes the complete tournament bootstrap in one authorized transaction", async () => {
  const source = await readFile("app/americano/page.tsx", "utf8");
  const cloudWrite = source.indexOf('supabase.rpc("persist_app_shared_state_batch"');
  const failureGuard = source.indexOf('if(error){window.alert("No se pudo iniciar el torneo compartido de forma segura.');
  const persistCall = source.indexOf("persistLocal();");
  assert.ok(cloudWrite >= 0, "the atomic shared-state RPC must be used");
  assert.ok(failureGuard > cloudWrite, "RPC failure must be checked");
  assert.ok(persistCall > failureGuard, "local state must persist only after the transaction succeeds");
  assert.ok(source.includes('}}}else{persistLocal();}router.push("/etapa-clasificacion")'), "local-only pilot mode must keep its fallback outside the cloud branch and navigate after persistence");
  assert.match(source, /state_key:tournamentSharedKey\("pilot_fixture",tournamentKey\)/);
  assert.match(source, /state_key:tournamentSharedKey\("pilot_results",tournamentKey\)/);
  assert.match(source, /state_key:tournamentSharedKey\("pilot_schedule",tournamentKey\)/);
  assert.match(source, /state_key:tournamentSharedKey\("pilot_tournament_state",tournamentKey\)/);
  assert.doesNotMatch(source, /supabase\.from\("app_shared_state"\)\.upsert/);
});
