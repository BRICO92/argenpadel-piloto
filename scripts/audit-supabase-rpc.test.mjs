import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSupabaseRpcAudit, evaluateSecurityDefinerExposure, evaluateTransactionalRpcExposure, evaluatePublicAnonRpcExposure, parsePsqlSnapshot, parseConnectionString, classifyConnectionFailure, resolveAllowKnownStage7Baseline, applyKnownStage7Baseline } from "./audit-supabase-rpc.mjs";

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
  assert.deepEqual(parsePsqlSnapshot(`BEGIN
{"functionFound":true,"anonCanExecute":false}
ROLLBACK
`), {
    functionFound: true,
    anonCanExecute: false,
  });
});

test("rechaza una salida sin resultado JSON verificable", () => {
  assert.throws(() => parsePsqlSnapshot("NOTICE: no data"), /no devolvió un resultado JSON/);
});


test("parsea URI de Session pooler en variables libpq sin exponer credenciales", () => {
  const parsed = parseConnectionString("postgresql://argenpadel_auditor.projectref:Clave123@aws-0-sa-east-1.pooler.supabase.com:5432/postgres?sslmode=require");
  assert.equal(parsed.PGUSER, "argenpadel_auditor.projectref");
  assert.equal(parsed.PGPASSWORD, "Clave123");
  assert.equal(parsed.PGHOST, "aws-0-sa-east-1.pooler.supabase.com");
  assert.equal(parsed.PGPORT, "5432");
  assert.equal(parsed.PGDATABASE, "postgres");
  assert.equal(parsed.PGSSLMODE, "require");
});

test("rechaza una URI incompleta sin mostrar credenciales", () => {
  assert.throws(() => parseConnectionString("postgresql://postgres:secret@host"), /incompleta/);
});

test("clasifica error de autenticación sin exponer el mensaje original", () => {
  const finding = classifyConnectionFailure("FATAL: password authentication failed for user \"secret-user\"");
  assert.equal(finding.code, "SUPABASE_AUTH_FAILED");
  assert.doesNotMatch(finding.message, /secret-user|password authentication failed/i);
});

test("clasifica problemas de DNS y timeout", () => {
  assert.equal(classifyConnectionFailure("could not translate host name").code, "SUPABASE_DNS_FAILED");
  assert.equal(classifyConnectionFailure("connection timed out").code, "SUPABASE_CONNECTION_TIMEOUT");
});

const healthyTransactionalRpcs = [
  ...[
    "persist_app_shared_state_batch(uuid,jsonb)",
    "create_tournament_transaction(uuid,text,jsonb)",
  ].map((signature) => ({
    signature,
    securityDefiner: false,
    functionConfig: ["search_path=public, pg_temp"],
    definition: "IF NOT private.can_manage_org(p_organization_id) THEN RAISE EXCEPTION; END IF; INSERT INTO app_shared_state (...) ON CONFLICT (organization_id, state_key) DO UPDATE;",
    anonCanExecute: false,
    authenticatedCanExecute: true,
    serviceRoleCanExecute: false,
  })),
  ...[
    {
      signature: "persist_app_shared_state_batch(jsonb)",
      definition: "PERFORM public.persist_app_shared_state_batch(private.current_legacy_org_id(), p_entries);",
    },
    {
      signature: "create_tournament_transaction(text,jsonb)",
      definition: "PERFORM public.create_tournament_transaction(private.current_legacy_org_id(), p_tournament_id, p_entries);",
    },
  ].map((fn) => ({
    ...fn,
    securityDefiner: false,
    functionConfig: ["search_path=public, pg_temp"],
    anonCanExecute: false,
    authenticatedCanExecute: true,
    serviceRoleCanExecute: false,
  })),
  {
    signature: "private.current_legacy_org_id()",
    securityDefiner: false,
    functionConfig: ["search_path=public, pg_temp"],
    definition: "SELECT count(DISTINCT membership.organization_id) FROM public.organization_members membership WHERE membership.user_id = auth.uid() AND private.can_manage_org(membership.organization_id); IF v_organization_count <> 1 THEN RAISE EXCEPTION;",
    anonCanExecute: false,
    authenticatedCanExecute: true,
    serviceRoleCanExecute: false,
  },
];

test("aprueba RPC transaccionales solo con SECURITY INVOKER y ACL mínimos", () => {
  const report = evaluateTransactionalRpcExposure(healthyTransactionalRpcs);
  assert.equal(report.ok, true);
  assert.equal(report.status, "passed");
  assert.equal(report.errors, 0);
  assert.equal(report.functionsChecked, 5);
});

test("falla si una RPC transaccional queda ejecutable por anon", () => {
  const functions = healthyTransactionalRpcs.map((fn) =>
    fn.signature.startsWith("create_tournament_transaction") ? { ...fn, anonCanExecute: true } : fn
  );
  const report = evaluateTransactionalRpcExposure(functions);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "TRANSACTIONAL_RPC_ANON_EXECUTE"));
});

test("falla si una RPC transaccional pasa a SECURITY DEFINER o pierde search_path", () => {
  const functions = healthyTransactionalRpcs.map((fn) =>
    fn.signature.startsWith("persist_app_shared_state_batch")
      ? { ...fn, securityDefiner: true, functionConfig: [] }
      : fn
  );
  const report = evaluateTransactionalRpcExposure(functions);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "TRANSACTIONAL_RPC_SECURITY_DEFINER"));
  assert.ok(report.findings.some((item) => item.code === "TRANSACTIONAL_RPC_SEARCH_PATH_UNSAFE"));
});

test("falla si falta una RPC tenant-aware o service_role obtiene EXECUTE", () => {
  const report = evaluateTransactionalRpcExposure(
    healthyTransactionalRpcs.filter((fn) => fn.signature !== "create_tournament_transaction(uuid,text,jsonb)")
      .map((fn) => fn.signature === "persist_app_shared_state_batch(uuid,jsonb)" ? { ...fn, serviceRoleCanExecute: true } : fn),
  );
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "TRANSACTIONAL_RPC_MISSING"));
  assert.ok(report.findings.some((item) => item.code === "TRANSACTIONAL_RPC_SERVICE_ROLE_EXECUTE"));
});

test("falla si el adaptador legacy no verifica tenant o deja ejecutar anon", () => {
  const functions = healthyTransactionalRpcs.map((fn) =>
    fn.signature === "persist_app_shared_state_batch(jsonb)"
      ? { ...fn, anonCanExecute: true, definition: "PERFORM public.persist_app_shared_state_batch(p_entries);" }
      : fn
  );
  const report = evaluateTransactionalRpcExposure(functions);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "LEGACY_RPC_COMPATIBILITY_ANON_EXECUTE"));
  assert.ok(report.findings.some((item) => item.code === "LEGACY_RPC_COMPATIBILITY_TENANT_RESOLUTION"));
  assert.ok(report.findings.some((item) => item.code === "LEGACY_RPC_COMPATIBILITY_DELEGATION"));
});

test("falla si el resolvedor legacy acepta organizaciones ambiguas", () => {
  const functions = healthyTransactionalRpcs.map((fn) =>
    fn.signature === "private.current_legacy_org_id()"
      ? { ...fn, definition: "SELECT organization_id FROM organization_members LIMIT 1;" }
      : fn
  );
  const report = evaluateTransactionalRpcExposure(functions);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "LEGACY_ORG_RESOLVER_AMBIGUOUS"));
});

const fixedPath = ["search_path=public, pg_temp"];
const rlsHelperSignatures = [
  "private.can_manage_org(uuid)",
  "private.can_moderate_org(uuid)",
  "private.has_org_role(uuid,app_role[])",
  "private.is_org_member(uuid)",
  "private.is_superadmin()",
  "private.match_org_id(uuid)",
  "private.tournament_category_org_id(uuid)",
];
const authenticatedRpcSignatures = [
  "private.generate_tournament_sessions(uuid,date,integer,integer)",
  "private.lock_match_score(uuid,uuid)",
  "private.record_match_point(uuid,match_side,uuid)",
  "private.undo_last_match_point(uuid)",
];
const serviceOnlySignatures = [
  "apply_padeliq_result(uuid,uuid,numeric,numeric,numeric,integer,integer,numeric)",
  "tournament_org_id(uuid)",
];
const healthyDefinerSnapshot = [
  {
    signature: "bootstrap_initial_superadmin(text,text)",
    functionConfig: fixedPath,
    anonCanExecute: false,
    authenticatedCanExecute: true,
    serviceRoleCanExecute: false,
  },
  ...rlsHelperSignatures.map((signature) => ({
    signature, functionConfig: fixedPath, anonCanExecute: true,
    authenticatedCanExecute: true, serviceRoleCanExecute: true,
  })),
  ...authenticatedRpcSignatures.map((signature) => ({
    signature, functionConfig: fixedPath, anonCanExecute: false,
    authenticatedCanExecute: true, serviceRoleCanExecute: true,
  })),
  ...serviceOnlySignatures.map((signature) => ({
    signature, functionConfig: fixedPath, anonCanExecute: false,
    authenticatedCanExecute: false, serviceRoleCanExecute: true,
  })),
];

test("aprueba helpers RLS en private con permisos para evaluar políticas", () => {
  const report = evaluateSecurityDefinerExposure(healthyDefinerSnapshot);
  assert.equal(report.ok, true);
  assert.equal(report.errors, 0);
  assert.equal(report.warnings, 0);
});


test("acepta como warning el estado previo completo mientras la migración espera su ventana", () => {
  const legacySnapshot = healthyDefinerSnapshot.map((item) => ({
    ...item,
    signature: item.signature.startsWith("private.") ? item.signature.slice("private.".length) : item.signature,
  }));
  const report = evaluateSecurityDefinerExposure(legacySnapshot);
  assert.equal(report.ok, true);
  assert.equal(report.errors, 0);
  assert.equal(report.warnings, 11);
  assert.equal(report.findings.filter((item) => item.code === "RLS_HELPER_MIGRATION_PENDING").length, 7);
  assert.equal(report.findings.filter((item) => item.code === "MATCH_RPC_MIGRATION_PENDING").length, 4);
});

test("falla si un helper RLS permanece en public aunque también exista en private", () => {
  const report = evaluateSecurityDefinerExposure([
    ...healthyDefinerSnapshot,
    { signature: "match_org_id(uuid)", functionConfig: fixedPath, anonCanExecute: true,
      authenticatedCanExecute: true, serviceRoleCanExecute: true },
  ]);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "RLS_HELPER_STILL_PUBLIC"));
});

test("falla ante una nueva función SECURITY DEFINER ejecutable públicamente", () => {
  const report = evaluateSecurityDefinerExposure([
    ...healthyDefinerSnapshot,
    { signature: "new_admin_rpc(uuid)", functionConfig: fixedPath, anonCanExecute: true,
      authenticatedCanExecute: false, serviceRoleCanExecute: true },
  ]);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "UNEXPECTED_SECURITY_DEFINER_EXECUTE"));
});

test("acepta el bootstrap SECURITY DEFINER con EXECUTE exclusivo de authenticated", () => {
  const report = evaluateSecurityDefinerExposure(healthyDefinerSnapshot);
  assert.equal(report.ok, true);
  assert.equal(report.findings.some((item) => item.code === "AUTHENTICATED_BOOTSTRAP_RPC_ACL_CHANGED"), false);
});

test("falla si anon o service_role pueden ejecutar el bootstrap SECURITY DEFINER", () => {
  const functions = healthyDefinerSnapshot.map((item) =>
    item.signature === "bootstrap_initial_superadmin(text,text)"
      ? { ...item, anonCanExecute: true }
      : item
  );
  const report = evaluateSecurityDefinerExposure(functions);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "AUTHENTICATED_BOOTSTRAP_RPC_ACL_CHANGED"));
});

test("falla si un helper RLS privado pierde ejecución requerida por políticas existentes", () => {
  const functions = healthyDefinerSnapshot.map((item) =>
    item.signature === "private.match_org_id(uuid)" ? { ...item, anonCanExecute: false } : item
  );
  const report = evaluateSecurityDefinerExposure(functions);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "RLS_HELPER_EXECUTE_CHANGED"));
});

test("falla si cualquier SECURITY DEFINER carece de search_path fijo", () => {
  const functions = healthyDefinerSnapshot.map((item) =>
    item.signature === "private.record_match_point(uuid,match_side,uuid)" ? { ...item, functionConfig: [] } : item
  );
  const report = evaluateSecurityDefinerExposure(functions);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "SECDEF_SEARCH_PATH_UNSAFE"));
});

test("falla si falta una función esperada en el inventario live", () => {
  const functions = healthyDefinerSnapshot.filter((item) => item.signature !== "tournament_org_id(uuid)");
  const report = evaluateSecurityDefinerExposure(functions);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "EXPECTED_SECURITY_DEFINER_FUNCTION_MISSING"));
});


test("falla si una RPC transaccional no comprueba membresía o clave compuesta por organización", () => {
  const functions = healthyTransactionalRpcs.map((fn) =>
    fn.signature.startsWith("create_tournament_transaction")
      ? { ...fn, definition: "INSERT INTO app_shared_state (...) ON CONFLICT (state_key) DO UPDATE;" }
      : fn
  );
  const report = evaluateTransactionalRpcExposure(functions);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "TRANSACTIONAL_RPC_ORG_MEMBERSHIP_MISSING"));
  assert.ok(report.findings.some((item) => item.code === "TRANSACTIONAL_RPC_ORG_COMPOSITE_KEY_MISSING"));
});

test("allows only reviewed immutable pure functions for anon", () => {
  const functions = [
    "fixture_quality_score(numeric,numeric,numeric,numeric,numeric)",
    "normalized_player_pair(uuid,uuid)",
    "padeliq_confidence_multiplier(integer)",
    "padeliq_expected_score(numeric,numeric)",
    "padeliq_margin_multiplier(integer,integer)",
    "padeliq_pair_balance_penalty(numeric,numeric)",
    "padeliq_upset_multiplier(numeric,numeric)",
  ].map((signature) => ({
    signature,
    securityDefiner: false,
    volatility: "i",
    functionConfig: ["search_path=public, pg_temp"],
    definition: "select greatest(0, 1);",
  }));
  const report = evaluatePublicAnonRpcExposure(functions);
  assert.equal(report.ok, true);
  assert.equal(report.functionsChecked, 7);
});

test("rejects data-reading, trigger and unreviewed anonymous RPCs", () => {
  const report = evaluatePublicAnonRpcExposure([
    {
      signature: "fixture_candidate_penalty(uuid,uuid,uuid,uuid,uuid)",
      securityDefiner: false,
      volatility: "s",
      functionConfig: ["search_path=public, pg_temp"],
      definition: "select penalty from tournament_player_rating;",
    },
    {
      signature: "set_updated_at()",
      securityDefiner: false,
      volatility: "v",
      functionConfig: ["search_path=public, pg_temp"],
      definition: "new.updated_at := now();",
    },
  ]);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "UNREVIEWED_ANON_RPC"));
});

test("rejects mutable or SECURITY DEFINER functions from the anonymous allowlist", () => {
  const report = evaluatePublicAnonRpcExposure([{
    signature: "padeliq_expected_score(numeric,numeric)",
    securityDefiner: true,
    volatility: "s",
    functionConfig: ["search_path=public, pg_temp"],
    definition: "select 1;",
  }]);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "ANON_RPC_SECURITY_DEFINER"));
  assert.ok(report.findings.some((item) => item.code === "ANON_RPC_NOT_IMMUTABLE"));
});

test("el baseline RPC sólo se tolera antes de completar la seguridad Stage 7", () => {
  assert.equal(resolveAllowKnownStage7Baseline("true", false), true);
  assert.equal(resolveAllowKnownStage7Baseline("true", true), false);
  assert.equal(resolveAllowKnownStage7Baseline("false", false), false);
});

test("sólo convierte hallazgos Stage 7 conocidos en advertencias", () => {
  const findings = [
    { severity: "error", code: "TRANSACTIONAL_RPC_MISSING" },
    { severity: "error", code: "UNREVIEWED_ANON_RPC" },
    { severity: "error", code: "PADeliq_ANON_EXECUTE" },
  ];
  applyKnownStage7Baseline(findings, true);
  assert.equal(findings[0].severity, "warning");
  assert.equal(findings[1].severity, "warning");
  assert.equal(findings[2].severity, "error");
});
