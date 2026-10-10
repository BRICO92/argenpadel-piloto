import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import path from "node:path";

const EXPECTED_SIGNATURE =
  "apply_padeliq_result(uuid,uuid,numeric,numeric,numeric,integer,integer,numeric)";

const LIVE_QUERY = String.raw`
BEGIN READ ONLY;
SELECT json_build_object(
  'functionFound', p.oid IS NOT NULL,
  'signature', CASE WHEN p.oid IS NULL THEN NULL ELSE p.oid::regprocedure::text END,
  'securityDefiner', p.prosecdef,
  'functionConfig', p.proconfig,
  'acl', p.proacl::text,
  'anonCanExecute', CASE WHEN p.oid IS NULL THEN NULL ELSE has_function_privilege('anon', p.oid, 'EXECUTE') END,
  'authenticatedCanExecute', CASE WHEN p.oid IS NULL THEN NULL ELSE has_function_privilege('authenticated', p.oid, 'EXECUTE') END,
  'serviceRoleCanExecute', CASE WHEN p.oid IS NULL THEN NULL ELSE has_function_privilege('service_role', p.oid, 'EXECUTE') END
)::text
FROM (SELECT to_regprocedure('public.apply_padeliq_result(uuid,uuid,numeric,numeric,numeric,integer,integer,numeric)') AS oid) target
LEFT JOIN pg_proc p ON p.oid = target.oid;
ROLLBACK;
`;

function configHasExpectedSearchPath(config) {
  const values = Array.isArray(config) ? config : typeof config === "string" ? [config] : [];
  return values.some((value) => /^search_path\s*=\s*public\s*,\s*pg_temp$/i.test(value));
}

/**
 * Evaluate a sanitized live database snapshot. Kept pure so tests can exercise
 * healthy and unhealthy database states without credentials or network access.
 */
export function evaluateSupabaseRpcAudit(snapshot) {
  const findings = [];
  const add = (severity, code, message) => findings.push({ severity, code, message });

  if (!snapshot || snapshot.functionFound !== true) {
    add("error", "PADeliq_RPC_MISSING", "No se encontró la función PadelIQ con la firma esperada en Supabase.");
  } else {
    if (snapshot.securityDefiner !== true) {
      add("warning", "PADeliq_SECURITY_MODE_CHANGED", "La función ya no es SECURITY DEFINER; revisar si el cambio coincide con el diseño esperado.");
    }
    if (!configHasExpectedSearchPath(snapshot.functionConfig)) {
      add("error", "PADeliq_SEARCH_PATH_UNSAFE", "La función no tiene el search_path esperado: public, pg_temp.");
    }
    if (snapshot.anonCanExecute !== false) {
      add("error", "PADeliq_ANON_EXECUTE", "El rol anon puede ejecutar la función o no se pudo verificar su permiso.");
    }
    if (snapshot.authenticatedCanExecute !== false) {
      add("error", "PADeliq_AUTHENTICATED_EXECUTE", "El rol authenticated puede ejecutar la función o no se pudo verificar su permiso.");
    }
    if (snapshot.serviceRoleCanExecute !== true) {
      add("error", "PADeliq_SERVICE_ROLE_EXECUTE", "El rol service_role no puede ejecutar la función o no se pudo verificar su permiso.");
    }
  }

  const errors = findings.filter((item) => item.severity === "error").length;
  const warnings = findings.filter((item) => item.severity === "warning").length;
  return {
    status: errors ? "failed" : warnings ? "warning" : "passed",
    ok: errors === 0,
    checked: "live-supabase",
    function: EXPECTED_SIGNATURE,
    errors,
    warnings,
    findings,
  };
}

export function parsePsqlSnapshot(stdout) {
  const lines = stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const jsonLine = [...lines].reverse().find((line) => line.startsWith("{") && line.endsWith("}"));
  if (!jsonLine) throw new Error("La consulta no devolvió un resultado JSON verificable.");
  return JSON.parse(jsonLine);
}

function printReport(report) {
  console.log(JSON.stringify(report, null, 2));
}

async function main() {
  const connectionString = process.env.SUPABASE_DB_URL;
  if (!connectionString) {
    printReport({
      status: "not_run",
      ok: null,
      checked: "live-supabase",
      reason: "SUPABASE_DB_URL no está configurada; la base de datos en vivo NO fue verificada.",
      action: "Configurar SUPABASE_DB_URL como secreto protegido de GitHub Actions para habilitar esta comprobación.",
    });
    // Fail closed: an unexecuted live audit must block the security check.
    process.exitCode = 3;
    return;
  }

  const result = spawnSync(
    "psql",
    ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-c", LIVE_QUERY],
    {
      encoding: "utf8",
      timeout: 30_000,
      maxBuffer: 1024 * 1024,
      windowsHide: true,
      // libpq accepts a PostgreSQL URI in PGDATABASE; keep it out of argv.
      env: { ...process.env, PGDATABASE: connectionString },
    },
  );

  if (result.error || result.status !== 0) {
    // Never print stderr: it may contain connection details or sensitive values.
    printReport({
      status: "failed",
      ok: false,
      checked: "live-supabase",
      errors: 1,
      findings: [{
        severity: "error",
        code: "SUPABASE_QUERY_FAILED",
        message: result.error?.code === "ENOENT"
          ? "No está instalado psql; no se pudo consultar Supabase."
          : "Falló la consulta de solo lectura a Supabase. Revisar conexión y permisos del secreto sin exponer credenciales.",
      }],
    });
    process.exitCode = 2;
    return;
  }

  let snapshot;
  try {
    snapshot = parsePsqlSnapshot(result.stdout);
  } catch {
    printReport({
      status: "failed",
      ok: false,
      checked: "live-supabase",
      errors: 1,
      findings: [{ severity: "error", code: "SUPABASE_INVALID_RESPONSE", message: "Supabase no devolvió un resultado interpretable; auditoría incompleta." }],
    });
    process.exitCode = 2;
    return;
  }

  const report = evaluateSupabaseRpcAudit(snapshot);
  printReport(report);
  if (!report.ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(() => {
    console.error("La auditoría en vivo de Supabase no pudo completarse.");
    process.exitCode = 2;
  });
}
