import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("new tournament state and active registry are committed before local state is replaced", async () => {
  const source = await readFile("app/nuevo-torneo/page.tsx", "utf8");
  const start = source.indexOf("const continueFlow=async()=>{");
  const end = source.indexOf("return <main", start);
  assert.ok(start >= 0 && end > start, "continueFlow must exist");
  const flow = source.slice(start, end);
  const transaction = flow.indexOf('db.rpc("create_tournament_transaction"');
  const clearLegacy = flow.indexOf('localStorage.removeItem("argenpadel-piloto-fixture")');
  const saveConfig = flow.indexOf('localStorage.setItem("argenpadel-pilot-config"');
  const saveRegistry = flow.indexOf('localStorage.setItem("argenpadel-tournament-registry"');
  assert.ok(transaction >= 0, "shared creation must use the database transaction");
  assert.ok(clearLegacy > transaction, "legacy local keys are preserved until the transaction succeeds");
  assert.ok(saveConfig > transaction, "the active local config is replaced only after the transaction succeeds");
  assert.ok(saveRegistry > transaction, "the registry cache is updated only after the transaction succeeds");
  assert.doesNotMatch(flow, /\.upsert\(/, "the creation flow must not split the database transaction into independent upserts");
  assert.doesNotMatch(flow, /app_shared_state["']\)\.delete/, "creation must not delete legacy shared state outside the transaction");
});
