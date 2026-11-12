import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("./20261110030000_org_scoped_shared_state_rpcs.sql", import.meta.url), "utf8");

test("shared-state RPCs require database-verified organization management", () => {
  assert.match(sql, /p_organization_id uuid[\s\S]*private\.can_manage_org\(p_organization_id\)/i);
  assert.match(sql, /SECURITY INVOKER/i);
  assert.match(sql, /SET row_security = on/i);
  assert.match(sql, /SET search_path = public, pg_temp/i);
  assert.doesNotMatch(sql, /auth\.jwt\(\).*role|app_metadata/i);
});

test("shared-state writes use the organization composite key", () => {
  assert.match(sql, /INSERT INTO public\.app_shared_state \(organization_id, state_key, data, updated_at\)/i);
  assert.match(sql, /ON CONFLICT \(organization_id, state_key\) DO UPDATE/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.persist_app_shared_state_batch\(uuid, jsonb\) FROM PUBLIC, anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.persist_app_shared_state_batch\(uuid, jsonb\) TO authenticated/i);
});

test("tournament creation inserts the canonical tournament row in the same transaction", () => {
  assert.match(sql, /INSERT INTO public\.tournaments[\s\S]*organization_id[\s\S]*ON CONFLICT \(id\) DO UPDATE/i);
  assert.match(sql, /public\.tournaments\.organization_id = p_organization_id/i);
  assert.match(sql, /p_tournament_id text[\s\S]*valid UUID tournament ID/i);
});

test("legacy RPC signatures remain as authenticated, tenant-resolving compatibility bridges", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION private\.current_legacy_org_id\(\)/i);
  assert.match(sql, /SECURITY INVOKER[\s\S]*?current_legacy_org_id/i);
  assert.match(sql, /count\(DISTINCT membership\.organization_id\)/i);
  assert.match(sql, /v_organization_count <> 1/i);
  assert.match(sql, /private\.can_manage_org\(membership\.organization_id\)/i);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.persist_app_shared_state_batch\(\s*p_entries jsonb\s*\)[\s\S]*?PERFORM public\.persist_app_shared_state_batch\(\s*private\.current_legacy_org_id\(\),\s*p_entries/i);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.create_tournament_transaction\(\s*p_tournament_id text,\s*p_entries jsonb\s*\)[\s\S]*?PERFORM public\.create_tournament_transaction\(\s*private\.current_legacy_org_id\(\),\s*p_tournament_id,\s*p_entries/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.persist_app_shared_state_batch\(jsonb\) FROM PUBLIC, anon, service_role/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.persist_app_shared_state_batch\(jsonb\) TO authenticated/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.create_tournament_transaction\(text, jsonb\) FROM PUBLIC, anon, service_role/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.create_tournament_transaction\(text, jsonb\) TO authenticated/i);
});

test("tournament creation retries can update only DRAFT tournaments", () => {
  const creation = sql.split("CREATE OR REPLACE FUNCTION public.create_tournament_transaction(")[1]
    ?.split("-- Compatibility bridge")[0] || "";
  assert.match(
    creation,
    /ON CONFLICT \(id\) DO UPDATE[\s\S]*?WHERE public\.tournaments\.organization_id = p_organization_id\s+AND public\.tournaments\.status = 'DRAFT'[\s\S]*?RETURNING id INTO v_persisted_tournament_id/i,
  );
  assert.match(creation, /SELECT tournament\.organization_id, tournament\.status[\s\S]*?FOR UPDATE/i);
  assert.match(creation, /v_existing_status IS DISTINCT FROM 'DRAFT'/i);
  assert.match(creation, /Only DRAFT tournaments can be updated through the creation transaction/i);
  assert.match(creation, /ERRCODE = '55000'/i);
});

test("tournament update guard is concurrency-safe and fails closed on inaccessible conflicts", () => {
  const creation = sql.split("CREATE OR REPLACE FUNCTION public.create_tournament_transaction(")[1]
    ?.split("-- Compatibility bridge")[0] || "";
  assert.match(creation, /AND public\.tournaments\.status = 'DRAFT'/i);
  assert.match(creation, /IF NOT FOUND OR v_existing_organization_id IS DISTINCT FROM p_organization_id/i);
  assert.match(creation, /ERRCODE = '42501'/i);
  assert.match(creation, /ERRCODE = '40001'/i);
});

test("tournament creation rejects legacy-finalized and archived state even when canonical status is stale", () => {
  const creation = sql.split("CREATE OR REPLACE FUNCTION public.create_tournament_transaction(")[1]
    ?.split("-- Compatibility bridge")[0] || "";
  assert.match(creation, /shared\.state_key = 'pilot_tournament_state_' \|\| p_tournament_id/i);
  assert.match(creation, /shared\.organization_id = p_organization_id[\s\S]*?FOR UPDATE/i);
  assert.match(creation, /v_existing_tournament_state ->> 'phase'/i);
  assert.match(creation, /v_existing_tournament_state ->> 'status'/i);
  assert.match(creation, /IN \('FINALIZADO', 'FINISHED', 'COMPLETED'\)/i);
  assert.match(creation, /archive\.state_key = 'pilot_tournament_archive_' \|\| p_tournament_id/i);
  assert.match(creation, /Finalized tournaments are immutable/i);
  assert.match(creation, /Archived tournaments are immutable/i);
});

test("finalization guard serializes against concurrent updates of the tournament state row", () => {
  const creation = sql.split("CREATE OR REPLACE FUNCTION public.create_tournament_transaction(")[1]
    ?.split("-- Compatibility bridge")[0] || "";
  assert.match(creation, /FROM public\.app_shared_state AS shared[\s\S]*?FOR UPDATE/i);
  assert.match(creation, /RAISE EXCEPTION 'Finalized tournaments are immutable'[\s\S]*?ERRCODE = '55000'/i);
});

test("generic shared-state RPC allows finalization once but blocks all later tournament writes", () => {
  const persist = sql.split("CREATE OR REPLACE FUNCTION public.persist_app_shared_state_batch(")[1]
    ?.split("CREATE OR REPLACE FUNCTION public.create_tournament_transaction(")[0] || "";
  assert.match(persist, /shared\.state_key = 'pilot_tournament_state_' \|\| v_tournament_id/i);
  assert.match(persist, /shared\.organization_id = p_organization_id[\s\S]*?FOR UPDATE/i);
  assert.match(persist, /IN \('FINALIZADO', 'FINISHED', 'COMPLETED'\)/i);
  assert.match(persist, /archive\.state_key = 'pilot_tournament_archive_' \|\| v_tournament_id/i);
  assert.match(persist, /Finalized tournaments are immutable/i);
  assert.match(persist, /Archived tournaments are immutable/i);
  assert.match(persist, /ERRCODE = '55000'/i);
});

test("table triggers prevent direct PostgREST writes from changing finalized tournaments", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION private\.prevent_finalized_tournament_mutation\(\)[\s\S]*?SECURITY INVOKER/i);
  assert.match(sql, /BEFORE INSERT OR UPDATE ON public\.app_shared_state[\s\S]*?EXECUTE FUNCTION private\.prevent_finalized_tournament_mutation\(\)/i);
  assert.match(sql, /BEFORE UPDATE OR DELETE ON public\.tournaments[\s\S]*?EXECUTE FUNCTION private\.prevent_finalized_tournament_mutation\(\)/i);
  assert.match(sql, /NEW\.state_key = 'pilot_tournament_state_' \|\| v_tournament_id[\s\S]*?v_new_state_final/i);
  assert.match(sql, /Tournament archives are immutable/i);
  assert.match(sql, /SELECT tournament\.status::text[\s\S]*?INTO v_tournament_status/i);
  assert.match(sql, /v_tournament_status IN \('FINISHED', 'CANCELLED'\)/i);
  assert.match(sql, /Finished or cancelled tournaments are immutable/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION private\.prevent_finalized_tournament_mutation\(\) FROM PUBLIC, anon, authenticated, service_role/i);
});

test("all tournament-scoped state keys are protected after finalization", () => {
  const trigger = sql.split("CREATE OR REPLACE FUNCTION private.prevent_finalized_tournament_mutation()")[1]
    ?.split("REVOKE ALL ON FUNCTION private.prevent_finalized_tournament_mutation")[0] || "";
  assert.match(trigger, /pilot_\(\?:fixture\|results\|schedule\|tournament_state\|knockout\|padeliq\|pairs\)_\(\[0-9a-fA-F-\]\{36\}\)/i);
  assert.match(trigger, /SELECT shared\.data[\s\S]*?shared\.state_key = 'pilot_tournament_state_' \|\| v_tournament_id[\s\S]*?FOR UPDATE/i);
  assert.match(trigger, /IF v_state_final THEN[\s\S]*?Finalized tournaments are immutable/i);
});

test("archive rows accept the legacy tournamentId field but remain immutable", () => {
  const trigger = sql.split("CREATE OR REPLACE FUNCTION private.prevent_finalized_tournament_mutation()")[1]
    ?.split("REVOKE ALL ON FUNCTION private.prevent_finalized_tournament_mutation")[0] || "";
  assert.match(trigger, /COALESCE\(NEW\.data ->> 'id', NEW\.data ->> 'tournamentId'\)/i);
  assert.match(trigger, /IF TG_OP = 'UPDATE' THEN[\s\S]*?Tournament archives are immutable/i);
});

test("normal finalization batch remains possible as a one-way transition", () => {
  const trigger = sql.split("CREATE OR REPLACE FUNCTION private.prevent_finalized_tournament_mutation()")[1]
    ?.split("REVOKE ALL ON FUNCTION private.prevent_finalized_tournament_mutation")[0] || "";
  assert.match(trigger, /TG_OP = 'UPDATE'[\s\S]*?NEW\.state_key = 'pilot_tournament_state_' \|\| v_tournament_id[\s\S]*?v_new_state_final/i);
  assert.match(trigger, /v_archive_exists[\s\S]*?v_new_state_final/i);
  assert.match(sql, /ORDER BY entry\.value ->> 'state_key'/i);
});
