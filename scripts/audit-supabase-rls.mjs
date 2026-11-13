import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import path from "node:path";
import {
  parseConnectionString,
  parsePsqlSnapshot,
  classifyConnectionFailure,
} from "./audit-supabase-rpc.mjs";

const LIVE_QUERY = String.raw`
BEGIN READ ONLY;
WITH table_rows AS (
  SELECT
    n.nspname AS schema_name,
    c.relname AS table_name,
    c.relrowsecurity AS rls_enabled,
    c.relforcerowsecurity AS force_rls,
    json_build_object(
      'anon', json_build_object(
        'select', has_table_privilege('anon', c.oid, 'SELECT'),
        'insert', has_table_privilege('anon', c.oid, 'INSERT'),
        'update', has_table_privilege('anon', c.oid, 'UPDATE'),
        'delete', has_table_privilege('anon', c.oid, 'DELETE')
      ),
      'authenticated', json_build_object(
        'select', has_table_privilege('authenticated', c.oid, 'SELECT'),
        'insert', has_table_privilege('authenticated', c.oid, 'INSERT'),
        'update', has_table_privilege('authenticated', c.oid, 'UPDATE'),
        'delete', has_table_privilege('authenticated', c.oid, 'DELETE')
      )
    ) AS role_privileges,
    COALESCE(policy_rows.policy_count, 0) AS policy_count,
    COALESCE(policy_rows.policies, '[]'::json) AS policies
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  LEFT JOIN LATERAL (
    SELECT
      count(*) AS policy_count,
      json_agg(json_build_object(
        'name', p.policyname,
        'permissive', p.permissive,
        'roles', p.roles,
        'command', p.cmd,
        'using', p.qual,
        'withCheck', p.with_check
      ) ORDER BY p.policyname) AS policies
    FROM pg_policies p
    WHERE p.schemaname = n.nspname AND p.tablename = c.relname
  ) policy_rows ON true
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
)
SELECT json_build_object(
  'tables',
  COALESCE(json_agg(json_build_object(
    'schema', schema_name,
    'table', table_name,
    'rlsEnabled', rls_enabled,
    'forceRls', force_rls,
    'privileges', role_privileges,
    'policyCount', policy_count,
    'policies', policies
  ) ORDER BY table_name), '[]'::json),
  'stage7SecurityApplied',
  (
    EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'app_shared_state'
        AND column_name = 'organization_id'
    )
    AND to_regprocedure('public.bootstrap_initial_superadmin(text,text)') IS NOT NULL
    AND to_regprocedure('public.persist_app_shared_state_batch(uuid,jsonb)') IS NOT NULL
    AND to_regprocedure('private.current_legacy_org_id()') IS NOT NULL
    AND to_regclass('public.public_tournament_registry') IS NOT NULL
    AND to_regclass('public.organization_members_user_role_idx') IS NOT NULL
    AND NOT has_table_privilege('anon', 'public.app_shared_state', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.gallery_photos', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.gallery_photos', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.organizations', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.organizations', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.profiles', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.profiles', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.sponsors', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.sponsors', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.tournaments', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.americano_configs', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.americano_configs', 'INSERT')
    AND NOT has_function_privilege('anon', 'public.fixture_candidate_penalty(uuid,uuid,uuid,uuid,uuid)', 'EXECUTE')
  )
)::text
FROM table_rows;
ROLLBACK;
`;

const WRITE_PRIVILEGES = ["select", "insert", "update", "delete"];
const KNOWN_RAW_PUBLIC_READ_TABLES = new Set([
  "app_shared_state",
  "gallery_photos",
  "organizations",
  "profiles",
  "sponsors",
  "tournaments",
]);

function isOrganizationScopedSharedStatePolicy(policy) {
  const command = String(policy?.command ?? policy?.cmd ?? "").toUpperCase();
  const rawRoles = policy?.roles;
  const roles = Array.isArray(rawRoles)
    ? rawRoles.map((role) => String(role).toLowerCase())
    : typeof rawRoles === "string"
      ? rawRoles.replace(/[{}]/g, "").split(",").map((role) => role.trim().toLowerCase())
      : ["public"];
  const predicate = String(policy?.using ?? policy?.qual ?? "").toLowerCase();
  return (command === "SELECT" || command === "ALL") &&
    (roles.includes("authenticated") || roles.includes("public")) &&
    predicate.includes("private.can_manage_org") &&
    /can_manage_org\s*\(\s*organization_id\s*\)/i.test(predicate);
}

function hasOrganizationScopedReadPolicy(table) {
  const policies = Array.isArray(table?.policies) ? table.policies : [];
  const applicable = policies.filter((policy) => {
    const command = String(policy?.command ?? policy?.cmd ?? "").toUpperCase();
    const rawRoles = policy?.roles;
    const roles = Array.isArray(rawRoles)
      ? rawRoles.map((role) => String(role).toLowerCase())
      : typeof rawRoles === "string"
        ? rawRoles.replace(/[{}]/g, "").split(",").map((role) => role.trim().toLowerCase())
        : ["public"];
    return (command === "SELECT" || command === "ALL") &&
      (roles.includes("authenticated") || roles.includes("public"));
  });
  return applicable.length > 0 && applicable.every((policy) => {
    const predicate = String(policy?.using ?? policy?.qual ?? "").toLowerCase();
    return predicate.includes("private.can_manage_org") &&
      /can_manage_org\s*\(\s*organization_id\s*\)/i.test(predicate) &&
      !/\bor\b|\bnot\b|<>|!=/i.test(predicate);
  });
}

function hasPublicRolePrivileges(privileges) {
  return ["anon", "authenticated"].some((role) =>
    WRITE_PRIVILEGES.some((privilege) => privileges?.[role]?.[privilege] === true),
  );
}

/** Evaluate a sanitized read-only snapshot of public tables, grants, RLS and policies. */
export function resolveAllowKnownBaseline(flagValue, stage7SecurityApplied) {
  return flagValue === "true" && stage7SecurityApplied === false;
}

export function evaluateSupabaseRlsAudit(snapshot, { allowKnownBaseline = false } = {}) {
  const findings = [];
  const add = (severity, code, message, table = undefined) => {
    findings.push({ severity, code, message, ...(table ? { table } : {}) });
  };

  if (!snapshot || !Array.isArray(snapshot.tables)) {
    add("error", "RLS_SNAPSHOT_MISSING", "No se pudo enumerar la superficie de tablas, permisos y políticas de public.");
    return { status: "failed", ok: false, checked: "live-supabase-rls", tablesChecked: 0, errors: 1, warnings: 0, findings };
  }

  for (const table of snapshot.tables) {
    const name = typeof table?.table === "string" ? table.table : "(tabla sin nombre)";
    const hasPrivileges = hasPublicRolePrivileges(table?.privileges);
    const anonSelect = table?.privileges?.anon?.select === true;
    const authenticatedSelect = table?.privileges?.authenticated?.select === true;

    if (KNOWN_RAW_PUBLIC_READ_TABLES.has(name)) {
      const unsafeRead =
        name === "app_shared_state"
          ? anonSelect || (authenticatedSelect && (table.policies ?? []).some((policy) => !isOrganizationScopedSharedStatePolicy(policy)))
          : name === "tournaments"
            ? anonSelect || (authenticatedSelect && !hasOrganizationScopedReadPolicy(table))
            : anonSelect || authenticatedSelect;
      if (unsafeRead) {
        add(
          allowKnownBaseline ? "warning" : "error",
          "RAW_TENANT_DATA_READ_EXPOSED",
          "La tabla " + name + " conserva lectura directa sin el límite de seguridad requerido; los clientes deben usar modelos públicos allowlisted o políticas tenant-scoped.",
          name,
        );
      }
    }
    if (table?.rlsEnabled !== true && hasPrivileges) {
      add("error", "PUBLIC_TABLE_WITHOUT_RLS", `La tabla public.${name} concede permisos a anon/authenticated pero RLS no está habilitado.`, name);
    } else if (table?.rlsEnabled !== true) {
      add("warning", "RLS_DISABLED_NO_PUBLIC_GRANT", `La tabla public.${name} no tiene RLS; no se detectaron permisos directos de anon/authenticated, confirmar que sea intencional.`, name);
    }

    if (table?.rlsEnabled === true && Number(table.policyCount) === 0) {
      if (hasPrivileges) {
        add("warning", "RLS_NO_POLICIES_WITH_GRANTS", `La tabla public.${name} tiene RLS pero ninguna política y permisos de tabla para anon/authenticated; las filas quedan denegadas por RLS, confirmar que sea intencional.`, name);
      } else {
        add("info", "RLS_NO_POLICIES_SERVICE_ONLY", `La tabla public.${name} tiene RLS sin políticas y sin permisos directos para anon/authenticated; parece restringida a roles privilegiados.`, name);
      }
    }

    if (table?.rlsEnabled === true && Number(table.policyCount) > 0 && !Array.isArray(table.policies)) {
      add("error", "RLS_POLICY_DETAILS_MISSING", `No se pudieron verificar los detalles de las políticas de public.${name}.`, name);
    }
  }

  const errors = findings.filter((item) => item.severity === "error").length;
  const warnings = findings.filter((item) => item.severity === "warning").length;
  const info = findings.filter((item) => item.severity === "info").length;
  return {
    status: errors ? "failed" : warnings ? "warning" : "passed",
    ok: errors === 0,
    checked: "live-supabase-rls",
    tablesChecked: snapshot.tables.length,
    errors,
    warnings,
    info,
    findings,
  };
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
      checked: "live-supabase-rls",
      reason: "SUPABASE_DB_URL no está configurada; RLS, permisos y políticas reales NO fueron verificados.",
    });
    process.exitCode = 3;
    return;
  }

  let connectionEnv;
  try {
    connectionEnv = parseConnectionString(connectionString);
  } catch (error) {
    printReport({
      status: "failed",
      ok: false,
      checked: "live-supabase-rls",
      errors: 1,
      findings: [{ severity: "error", code: "SUPABASE_URL_INVALID", message: error.message }],
    });
    process.exitCode = 2;
    return;
  }

  const result = spawnSync(
    "psql",
    ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-c", LIVE_QUERY],
    {
      encoding: "utf8",
      timeout: 30_000,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
      env: { ...process.env, ...connectionEnv },
    },
  );

  if (result.error || result.status !== 0) {
    const finding = classifyConnectionFailure(result.stderr, result.error?.code);
    printReport({
      status: "failed",
      ok: false,
      checked: "live-supabase-rls",
      errors: 1,
      findings: [{ severity: "error", ...finding }],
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
      checked: "live-supabase-rls",
      errors: 1,
      findings: [{ severity: "error", code: "SUPABASE_INVALID_RESPONSE", message: "Supabase no devolvió un resultado interpretable; auditoría RLS incompleta." }],
    });
    process.exitCode = 2;
    return;
  }

  const report = evaluateSupabaseRlsAudit(snapshot, {
    allowKnownBaseline: resolveAllowKnownBaseline(
      process.env.SUPABASE_AUDIT_ALLOW_KNOWN_BASELINE,
      snapshot.stage7SecurityApplied,
    ),
  });
  printReport(report);
  if (!report.ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(() => {
    console.error("La auditoría RLS de Supabase no pudo completarse.");
    process.exitCode = 2;
  });
}
