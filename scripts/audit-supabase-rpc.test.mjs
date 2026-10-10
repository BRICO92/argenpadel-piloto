import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSupabaseRpcAudit, parsePsqlSnapshot } from "./audit-supabase-rpc.mjs";

const healthySnapshot = {
  functionFound: true,
  signature: "apply_padeliq_result(uuid,uuid,numeric,numeric,numeric,integer,integer,numeric)",
  securityDefiner: true,
  functionConfig: ["search_path=public, pg_temp"],
  acl: "{postgres=X/postgres,service_role=X/postgres}",
  anonCanExecute: false,
  authenticatedCanExecute: false,
  serviceRoleCanExecute: true,
};

test("aprueba el estado de Supabase cuando coincide con la política de la Prioridad 1", () => {
  const report = evaluateSupabaseRpcAudit(healthySnapshot);
  assert.equal(report.status, "passed");
  assert.equal(report.ok, true);
  assert.equal(report.errors, 0);
  assert.equal(report.warnings, 0);
});

test("falla si anon puede ejecutar la RPC", () => {
  const report = evaluateSupabaseRpcAudit({ ...healthySnapshot, anonCanExecute: true });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "PADeliq_ANON_EXECUTE"));
});

test("falla si authenticated puede ejecutar la RPC", () => {
  const report = evaluateSupabaseRpcAudit({ ...healthySnapshot, authenticatedCanExecute: true });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "PADeliq_AUTHENTICATED_EXECUTE"));
});

test("falla si service_role perdió EXECUTE", () => {
  const report = evaluateSupabaseRpcAudit({ ...healthySnapshot, serviceRoleCanExecute: false });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "PADeliq_SERVICE_ROLE_EXECUTE"));
});

test("falla si falta la función o su firma exacta", () => {
  const report = evaluateSupabaseRpcAudit({ functionFound: false });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "PADeliq_RPC_MISSING"));
});

test("falla si el search_path no coincide con la configuración segura", () => {
  const report = evaluateSupabaseRpcAudit({ ...healthySnapshot, functionConfig: ["search_path=public"] });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "PADeliq_SEARCH_PATH_UNSAFE"));
});

test("no oculta permisos sin verificar: null en un rol público falla", () => {
  const report = evaluateSupabaseRpcAudit({ ...healthySnapshot, authenticatedCanExecute: null });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "PADeliq_AUTHENTICATED_EXECUTE"));
});

test("avisa si cambia el modo SECURITY DEFINER para revisión humana", () => {
  const report = evaluateSupabaseRpcAudit({ ...healthySnapshot, securityDefiner: false });
  assert.equal(report.ok, true);
  assert.equal(report.status, "warning");
  assert.equal(report.warnings, 1);
});

test("extrae JSON de salida de psql sin depender de espacios", () => {
  assert.deepEqual(parsePsqlSnapshot('BEGIN\\n{"functionFound":true,"anonCanExecute":false}\\nROLLBACK\\n'), {
    functionFound: true,
    anonCanExecute: false,
  });
});

test("rechaza una salida sin resultado JSON verificable", () => {
  assert.throws(() => parsePsqlSnapshot("NOTICE: no data"), /no devolvió un resultado JSON/);
});
