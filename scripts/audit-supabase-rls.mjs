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
    c.relkind AS relation_kind,
    COALESCE(c.reloptions @> ARRAY['security_invoker=true'], false) AS security_invoker,
    c.relrowsecurity AS rls_enabled,
    c.relforcerowsecurity AS force_rls,
    json_build_object(
      'anon', json_build_object(
        'select', has_table_privilege('anon', c.oid, 'SELECT'),
        'insert', has_table_privilege('anon', c.oid, 'INSERT'),
        'update', has_table_privilege('anon', c.oid, 'UPDATE'),
        'delete', has_table_privilege('anon', c.oid, 'DELETE'),
        'truncate', has_table_privilege('anon', c.oid, 'TRUNCATE'),
        'references', has_table_privilege('anon', c.oid, 'REFERENCES'),
        'trigger', has_table_privilege('anon', c.oid, 'TRIGGER'),
        'maintain', has_table_privilege('anon', c.oid, 'MAINTAIN')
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
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v')
)
SELECT json_build_object(
  'tables',
  COALESCE(json_agg(json_build_object(
    'schema', schema_name,
    'table', table_name,
    'relationKind', relation_kind,
    'securityInvoker', security_invoker,
    'rlsEnabled', rls_enabled,
    'forceRls', force_rls,
    'privileges', role_privileges,
    'policyCount', policy_count,
    'policies', policies
  ) ORDER BY table_name), '[]'::json),
  'sequences',
  COALESCE((
    SELECT json_agg(json_build_object(
      'schema', sequence_schema.nspname,
      'sequence', sequence_class.relname,
      'privileges', json_build_object(
        'anon', json_build_object(
          'select', has_sequence_privilege('anon', sequence_class.oid, 'SELECT'),
          'usage', has_sequence_privilege('anon', sequence_class.oid, 'USAGE'),
          'update', has_sequence_privilege('anon', sequence_class.oid, 'UPDATE')
        )
      )
    ) ORDER BY sequence_class.relname)
    FROM pg_class sequence_class
    JOIN pg_namespace sequence_schema ON sequence_schema.oid = sequence_class.relnamespace
    WHERE sequence_schema.nspname = 'public' AND sequence_class.relkind = 'S'
  ), '[]'::json),
  'defaultPrivileges',
  COALESCE((
    SELECT json_agg(json_build_object(
      'owner', owner_role.rolname,
      'objectType', default_acl.defaclobjtype,
      'grantee', CASE WHEN acl_entry.grantee = 0 THEN 'PUBLIC' ELSE COALESCE(grantee_role.rolname, 'UNKNOWN') END,
      'privilege', acl_entry.privilege_type
    ) ORDER BY default_acl.defaclobjtype, grantee, acl_entry.privilege_type)
    FROM pg_default_acl default_acl
    JOIN pg_roles owner_role ON owner_role.oid = default_acl.defaclrole
    JOIN pg_namespace default_schema ON default_schema.oid = default_acl.defaclnamespace
    CROSS JOIN LATERAL aclexplode(default_acl.defaclacl) acl_entry
    LEFT JOIN pg_roles grantee_role ON grantee_role.oid = acl_entry.grantee
    WHERE default_schema.nspname = 'public'
      AND (acl_entry.grantee = 0 OR grantee_role.rolname = 'anon')
  ), '[]'::json),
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

const WRITE_PRIVILEGES = ["select", "insert", "update", "delete", "maintain"];
const ANON_WRITE_PRIVILEGES = ["insert", "update", "delete", "truncate", "references", "trigger", "maintain"];
const ANON_INSERT_ALLOWLIST = new Set(["banner_clicks", "banner_impressions"]);
const ANON_SELECT_DENYLIST = new Set([
  "audit_logs",
  "americano_configs",
  "banner_clicks",
  "banner_impressions",
  "competition_notifications",
  "fixture_generations",
  "fixture_violations",
  "invoices",
  "league_configs",
  "match_replacement_requests",
  "match_reschedules",
  "moderation_actions",
  "moderation_queue",
  "gallery_photos",
  "organizations",
  "profiles",
  "sponsors",
  "tournaments",
  "organization_members",
  "player_availability",
  "registrations",
  "subscriptions",
  "tournament_opponent_history",
  "tournament_pair_history",
  "tournament_seeds",
]);
const ANON_SEQUENCE_USAGE_ALLOWLIST = new Set(["banner_clicks_id_seq", "banner_impressions_id_seq"]);

function hasOrganizationScopedSelectPolicy(table) {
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
    return { status: "failed", ok: false, checked: "live-supabase-rls", tablesChecked: 0, sequencesChecked: 0, defaultPrivilegesChecked: 0, errors: 1, warnings: 0, findings };
  }

  for (const table of snapshot.tables) {
    const name = typeof table?.table === "string" ? table.table : "(tabla sin nombre)";
    const hasPrivileges = hasPublicRolePrivileges(table?.privileges);
    const anonPrivileges = table?.privileges?.anon ?? {};
    const authenticatedPrivileges = table?.privileges?.authenticated ?? {};
    if (["organizations", "profiles", "sponsors"].includes(name) &&
        (anonPrivileges.select === true || authenticatedPrivileges.select === true)) {
      add(
        "error",
        "SENSITIVE_TABLE_READ_PRIVILEGE",
        "La tabla " + name + " contiene datos personales o de contacto y no debe ser legible directamente por roles cliente.",
        name,
      );
    }
    if (name === "tournaments" &&
        (anonPrivileges.select === true || (authenticatedPrivileges.select === true && !hasOrganizationScopedSelectPolicy(table)))) {
      add(
        "error",
        "TOURNAMENT_RAW_READ_NOT_TENANT_SCOPED",
        "La tabla tournaments debe leerse por organización; los datos públicos se sirven mediante read models allowlisted.",
        name,
      );
    }
    if (name === "gallery_photos" && (anonPrivileges.select === true || authenticatedPrivileges.select === true)) {
      add(
        "error",
        "GALLERY_DIRECT_READ_EXPOSED",
        "public.gallery_photos permite lectura directa sin resolver la organización; la galería pública debe pasar por public-read-models.",
        name,
      );
    }
    const viewReadableByApiRole =
      anonPrivileges.select === true || authenticatedPrivileges.select === true;
    if (
      table?.relationKind === "v" &&
      table?.securityInvoker !== true &&
      viewReadableByApiRole
    ) {
      add(
        "error",
        "PUBLIC_VIEW_SECURITY_DEFINER",
        `La vista public.${name} ejecuta con privilegios de su propietario y es legible por anon/authenticated; revocar la lectura o cambiar a security_invoker=true.`,
        name,
      );
    }
    if (anonPrivileges.select === true && ANON_SELECT_DENYLIST.has(name)) {
      add(
        "error",
        "ANON_TABLE_READ_PRIVILEGE",
        `El rol anon conserva SELECT directo sobre la tabla privada public.${name}; la lectura debe quedar reservada a authenticated y sus políticas.`,
        name,
      );
    }
    for (const privilege of ANON_WRITE_PRIVILEGES) {
      const intentionalAnalyticsInsert =
        privilege === "insert" && ANON_INSERT_ALLOWLIST.has(name);
      if (anonPrivileges[privilege] === true && !intentionalAnalyticsInsert) {
        add(
          "error",
          "ANON_TABLE_WRITE_PRIVILEGE",
          `El rol anon conserva el permiso directo ${privilege.toUpperCase()} sobre public.${name}; sólo se permite INSERT en las tablas de métricas públicas.`,
          name,
        );
      }
    }
    if (table?.relationKind !== "v" && table?.rlsEnabled !== true && hasPrivileges) {
      add("error", "PUBLIC_TABLE_WITHOUT_RLS", `La tabla public.${name} concede permisos a anon/authenticated pero RLS no está habilitado.`, name);
    } else if (table?.relationKind !== "v" && table?.rlsEnabled !== true) {
      add("warning", "RLS_DISABLED_NO_PUBLIC_GRANT", `La tabla public.${name} no tiene RLS; no se detectaron permisos directos de anon/authenticated, confirmar que sea intencional.`, name);
    }

    if (table?.relationKind !== "v" && table?.rlsEnabled === true && Number(table.policyCount) === 0) {
      if (hasPrivileges) {
        add("warning", "RLS_NO_POLICIES_WITH_GRANTS", `La tabla public.${name} tiene RLS pero ninguna política y permisos de tabla para anon/authenticated; las filas quedan denegadas por RLS, confirmar que sea intencional.`, name);
      } else {
        add("info", "RLS_NO_POLICIES_SERVICE_ONLY", `La tabla public.${name} tiene RLS sin políticas y sin permisos directos para anon/authenticated; parece restringida a roles privilegiados.`, name);
      }
    }

    if (table?.relationKind !== "v" && table?.rlsEnabled === true && Number(table.policyCount) > 0 && !Array.isArray(table.policies)) {
      add("error", "RLS_POLICY_DETAILS_MISSING", `No se pudieron verificar los detalles de las políticas de public.${name}.`, name);
    }

    if (name === "app_shared_state" && table?.rlsEnabled === true) {
      const anonCanRead = table?.privileges?.anon?.select === true;
      if (anonCanRead) {
        add(
          "error",
          "SHARED_STATE_ANON_READ_ALLOWED",
          "public.app_shared_state concede SELECT directo a anon; el estado operativo debe consultarse mediante un modelo público sanitizado.",
          name,
        );
      }

      if (Array.isArray(table.policies)) {
        const authenticatedReadPolicies = table.policies.filter((policy) => {
          const command = String(policy?.command ?? policy?.cmd ?? "").toUpperCase();
          const rawRoles = policy?.roles;
          const roles = Array.isArray(rawRoles)
            ? rawRoles.map((role) => String(role).toLowerCase())
            : typeof rawRoles === "string"
              ? rawRoles.replace(/[{}]/g, "").split(",").map((role) => role.trim().toLowerCase())
              : ["public"];
          // PostgreSQL ALL policies also apply to SELECT. A missing roles field
          // is treated as PUBLIC, matching PostgreSQL's default policy target.
          return (command === "SELECT" || command === "ALL") &&
            (roles.includes("authenticated") || roles.includes("public"));
        });
        const unsafeAuthenticatedRead = authenticatedReadPolicies.some((policy) => {
          const predicate = String(policy?.using ?? policy?.qual ?? "").toLowerCase();
          // Accept either the legacy positive server-managed admin claim
          // (while old schema is still deployed) or the tenant membership helper.
          // Both must be positive, scoped predicates; broad OR/NOT conditions
          // and key-based exceptions are never accepted.
          const positivePredicate =
            !/\bor\b|\bnot\b|<>|!=/i.test(predicate) &&
            !predicate.includes("state_key");
          const adminRolePredicate =
            positivePredicate &&
            predicate.includes("auth.jwt()") &&
            predicate.includes("app_metadata") &&
            /->>\s*'role'(?:::\w+)?\s*\)*\s*=\s*'admin'(?:::\w+)?/i.test(predicate);
          const organizationMembershipPredicate =
            positivePredicate &&
            predicate.includes("private.can_manage_org") &&
            /can_manage_org\s*\(\s*organization_id\s*\)/i.test(predicate);
          return !(adminRolePredicate || organizationMembershipPredicate);
        });
        if (table?.privileges?.authenticated?.select === true && unsafeAuthenticatedRead) {
          add(
            "error",
            "SHARED_STATE_AUTH_READ_NOT_ADMIN_SCOPED",
            "public.app_shared_state permite SELECT autenticado sin una condición verificable de rol administrador.",
            name,
          );
        }
      }
    }
  }

  const sequences = Array.isArray(snapshot.sequences) ? snapshot.sequences : [];
  for (const sequence of sequences) {
    const name = typeof sequence?.sequence === "string" ? sequence.sequence : "(secuencia sin nombre)";
    const anonPrivileges = sequence?.privileges?.anon ?? {};
    for (const privilege of ["select", "usage", "update"]) {
      const intentionalAnalyticsUsage =
        privilege === "usage" && ANON_SEQUENCE_USAGE_ALLOWLIST.has(name);
      if (anonPrivileges[privilege] === true && !intentionalAnalyticsUsage) {
        add(
          "error",
          "ANON_SEQUENCE_PRIVILEGE",
          `El rol anon conserva el permiso directo ${privilege.toUpperCase()} sobre la secuencia public.${name}; sólo se permite USAGE en las dos secuencias de métricas públicas.`,
          name,
        );
      }
    }
  }

  const defaultPrivileges = Array.isArray(snapshot.defaultPrivileges) ? snapshot.defaultPrivileges : [];
  const deniedDefaultPrivileges = {
    r: new Set(["SELECT", "INSERT", "UPDATE", "DELETE", "TRUNCATE", "REFERENCES", "TRIGGER", "MAINTAIN"]),
    S: new Set(["SELECT", "USAGE", "UPDATE"]),
    f: new Set(["EXECUTE"]),
  };
  for (const entry of defaultPrivileges) {
    const grantee = String(entry?.grantee ?? "").toUpperCase();
    const objectType = String(entry?.objectType ?? "");
    const privilege = String(entry?.privilege ?? "").toUpperCase();
    if ((grantee === "ANON" || grantee === "PUBLIC") && deniedDefaultPrivileges[objectType]?.has(privilege)) {
      const owner = String(entry?.owner ?? "");
      if (owner === "supabase_admin") {
        add(
          "warning",
          "PLATFORM_MANAGED_DEFAULT_PRIVILEGE",
          "El rol administrado supabase_admin conserva el privilegio por defecto " + privilege + " para " + grantee + " en public (tipo " + objectType + "); el rol postgres conectado no puede modificar esos defaults.",
        );
      } else {
        add(
          "error",
          "ANON_DEFAULT_PRIVILEGE",
          "El privilegio por defecto " + privilege + " para " + grantee + " sigue configurado por " + (owner || "un propietario desconocido") + " en el esquema public (tipo " + objectType + "); los nuevos objetos no deben heredar acceso anónimo.",
        );
      }
    }
  }

  if (allowKnownBaseline) {
    for (const finding of findings) {
      const knownPreStage7Findings = new Set([
        "ANON_TABLE_WRITE_PRIVILEGE",
        "ANON_TABLE_READ_PRIVILEGE",
        "ANON_SEQUENCE_PRIVILEGE",
        "ANON_DEFAULT_PRIVILEGE",
        "SHARED_STATE_ANON_READ_ALLOWED",
        "SHARED_STATE_AUTH_READ_NOT_ADMIN_SCOPED",
        "GALLERY_DIRECT_READ_EXPOSED",
        "SENSITIVE_TABLE_READ_PRIVILEGE",
        "TOURNAMENT_RAW_READ_NOT_TENANT_SCOPED",
      ]);
      const knownPreTenantFindings = knownPreStage7Findings.has(finding.code);
      if (knownPreTenantFindings) finding.severity = "warning";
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
    sequencesChecked: sequences.length,
    defaultPrivilegesChecked: defaultPrivileges.length,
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
