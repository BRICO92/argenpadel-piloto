import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import path from "node:path";

const EXPECTED_SIGNATURE =
  "apply_padeliq_result(uuid,uuid,numeric,numeric,numeric,integer,integer,numeric)";

const LIVE_QUERY = String.raw`
BEGIN READ ONLY;
WITH target AS (
  SELECT to_regprocedure('public.apply_padeliq_result(uuid,uuid,numeric,numeric,numeric,integer,integer,numeric)') AS oid
),
security_definers AS (
  SELECT
    p.oid::regprocedure::text AS signature,
    p.proconfig AS "functionConfig",
    has_function_privilege('anon', p.oid, 'EXECUTE') AS "anonCanExecute",
    has_function_privilege('authenticated', p.oid, 'EXECUTE') AS "authenticatedCanExecute",
    has_function_privilege('service_role', p.oid, 'EXECUTE') AS "serviceRoleCanExecute"
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname IN ('public', 'private') AND p.prokind = 'f' AND p.prosecdef
)
SELECT json_build_object(
  'target', (
    SELECT json_build_object(
      'functionFound', p.oid IS NOT NULL,
      'signature', CASE WHEN p.oid IS NULL THEN NULL ELSE p.oid::regprocedure::text END,
      'securityDefiner', p.prosecdef,
      'functionConfig', p.proconfig,
      'acl', p.proacl::text,
      'anonCanExecute', CASE WHEN p.oid IS NULL THEN NULL ELSE has_function_privilege('anon', p.oid, 'EXECUTE') END,
      'authenticatedCanExecute', CASE WHEN p.oid IS NULL THEN NULL ELSE has_function_privilege('authenticated', p.oid, 'EXECUTE') END,
      'serviceRoleCanExecute', CASE WHEN p.oid IS NULL THEN NULL ELSE has_function_privilege('service_role', p.oid, 'EXECUTE') END
    )
    FROM target LEFT JOIN pg_proc p ON p.oid = target.oid
  ),
  'securityDefinerFunctions',
  COALESCE(
    (SELECT json_agg(json_build_object(
      'signature', signature,
      'functionConfig', "functionConfig",
      'anonCanExecute', "anonCanExecute",
      'authenticatedCanExecute', "authenticatedCanExecute",
      'serviceRoleCanExecute', "serviceRoleCanExecute"
    ) ORDER BY signature) FROM security_definers),
    '[]'::json
  ),
  'anonymousFunctions',
  COALESCE(
    (SELECT json_agg(json_build_object(
      'signature', p.oid::regprocedure::text,
      'securityDefiner', p.prosecdef,
      'volatility', p.provolatile,
      'returns', pg_get_function_result(p.oid),
      'functionConfig', p.proconfig,
      'definition', p.prosrc
    ) ORDER BY p.proname, p.oid::regprocedure::text)
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
  ), '[]'::json),
  'transactionalRpcs',
  COALESCE(
    (SELECT json_agg(json_build_object(
      'signature', p.oid::regprocedure::text,
      'definition', p.prosrc,
      'securityDefiner', p.prosecdef,
      'functionConfig', p.proconfig,
      'anonCanExecute', has_function_privilege('anon', p.oid, 'EXECUTE'),
      'authenticatedCanExecute', has_function_privilege('authenticated', p.oid, 'EXECUTE'),
      'serviceRoleCanExecute', has_function_privilege('service_role', p.oid, 'EXECUTE')
    ) ORDER BY p.proname)
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE (
        (n.nspname = 'public' AND p.proname IN ('persist_app_shared_state_batch', 'create_tournament_transaction'))
        OR (n.nspname = 'private' AND p.proname = 'current_legacy_org_id')
      )
      AND p.prokind = 'f'
    ),
    '[]'::json
  ),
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
)::text;
ROLLBACK;
`;

function configHasExpectedSearchPath(config) {
  const values = Array.isArray(config) ? config : typeof config === "string" ? [config] : [];
  return values.some((value) => /^search_path\s*=\s*public\s*,\s*pg_temp$/i.test(value));
}

/** Parse a PostgreSQL URI into libpq environment variables without putting secrets in argv. */
export function parseConnectionString(connectionString) {
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("SUPABASE_DB_URL no tiene un formato PostgreSQL válido.");
  }

  if (!["postgres:", "postgresql:"].includes(url.protocol)) {
    throw new Error("SUPABASE_DB_URL debe usar el protocolo PostgreSQL.");
  }
  if (!url.hostname || !url.username || !url.password || !url.pathname || url.pathname === "/") {
    throw new Error("SUPABASE_DB_URL está incompleta: faltan host, usuario, contraseña o base de datos.");
  }

  let user;
  let password;
  let database;
  try {
    user = decodeURIComponent(url.username);
    password = decodeURIComponent(url.password);
    database = decodeURIComponent(url.pathname.slice(1));
  } catch {
    throw new Error("SUPABASE_DB_URL contiene codificación inválida.");
  }
  if (!user || !password || !database) {
    throw new Error("SUPABASE_DB_URL está incompleta: faltan usuario, contraseña o base de datos.");
  }

  const sslmode = url.searchParams.get("sslmode") || "require";
  const allowedSslModes = new Set(["require", "verify-ca", "verify-full"]);
  if (!allowedSslModes.has(sslmode)) {
    throw new Error("La conexión debe usar sslmode=require o una validación TLS más estricta.");
  }

  return {
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: user,
    PGPASSWORD: password,
    PGDATABASE: database,
    PGSSLMODE: sslmode,
  };
}

export function classifyConnectionFailure(stderr = "", errorCode = "") {
  const message = String(stderr).toLowerCase();
  if (errorCode === "ENOENT") return {
    code: "PSQL_NOT_INSTALLED",
    message: "No está instalado psql; no se pudo consultar Supabase.",
  };
  if (errorCode === "ETIMEDOUT" || /connection timed out|timeout expired|operation timed out/.test(message)) return {
    code: "SUPABASE_CONNECTION_TIMEOUT",
    message: "Se agotó el tiempo de conexión. Revisar host, puerto y disponibilidad del pooler.",
  };
  if (/password authentication failed|authentication failed|invalid password/.test(message)) return {
    code: "SUPABASE_AUTH_FAILED",
    message: "Supabase rechazó la autenticación. Revisar usuario y contraseña del auditor en el secreto, sin compartirlos.",
  };
  if (/could not translate host name|name or service not known|temporary failure in name resolution/.test(message)) return {
    code: "SUPABASE_DNS_FAILED",
    message: "No se pudo resolver el host de Supabase. Revisar el host de Session pooler.",
  };
  if (/no pg_hba.conf entry|not allowed to connect|connection refused|network is unreachable/.test(message)) return {
    code: "SUPABASE_NETWORK_OR_ACCESS_DENIED",
    message: "La conexión fue rechazada por la red o la política de acceso. Revisar host, puerto y configuración del pooler.",
  };
  if (/ssl|tls|certificate/.test(message)) return {
    code: "SUPABASE_TLS_FAILED",
    message: "Falló la negociación TLS. Verificar que la URI de Session pooler use SSL.",
  };
  if (/does not exist|permission denied|must be member|insufficient privilege/.test(message)) return {
    code: "SUPABASE_ROLE_OR_PERMISSION_FAILED",
    message: "La conexión llegó a PostgreSQL pero el usuario o sus permisos no permiten completar la consulta de auditoría.",
  };
  return {
    code: "SUPABASE_QUERY_FAILED",
    message: "Falló la consulta de solo lectura a Supabase. Revisar conexión y permisos del secreto sin exponer credenciales.",
  };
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

const KNOWN_STAGE7_BASELINE_CODES = new Set([
  "EXPECTED_SECURITY_DEFINER_FUNCTION_MISSING",
  "TRANSACTIONAL_RPC_MISSING",
  "LEGACY_RPC_COMPATIBILITY_MISSING",
  "LEGACY_RPC_COMPATIBILITY_SECURITY_DEFINER",
  "LEGACY_RPC_COMPATIBILITY_SEARCH_PATH",
  "LEGACY_RPC_COMPATIBILITY_ANON_EXECUTE",
  "LEGACY_RPC_COMPATIBILITY_AUTH_EXECUTE",
  "LEGACY_RPC_COMPATIBILITY_SERVICE_EXECUTE",
  "LEGACY_RPC_COMPATIBILITY_TENANT_RESOLUTION",
  "LEGACY_RPC_COMPATIBILITY_DELEGATION",
  "LEGACY_ORG_RESOLVER_MISSING",
  "UNREVIEWED_ANON_RPC",
]);

export function resolveAllowKnownStage7Baseline(flagValue, stage7SecurityApplied) {
  return flagValue === "true" && stage7SecurityApplied === false;
}

export function applyKnownStage7Baseline(findings, allowKnownBaseline) {
  if (!Array.isArray(findings)) return [];
  if (allowKnownBaseline) {
    for (const finding of findings) {
      if (KNOWN_STAGE7_BASELINE_CODES.has(finding.code) && finding.severity === "error") {
        finding.severity = "warning";
      }
    }
  }
  return findings;
}

const ANON_EXECUTE_ALLOWLIST = new Set([
  "fixture_quality_score(numeric,numeric,numeric,numeric,numeric)",
  "normalized_player_pair(uuid,uuid)",
  "padeliq_confidence_multiplier(integer)",
  "padeliq_expected_score(numeric,numeric)",
  "padeliq_margin_multiplier(integer,integer)",
  "padeliq_pair_balance_penalty(numeric,numeric)",
  "padeliq_upset_multiplier(numeric,numeric)",
]);

export function evaluatePublicAnonRpcExposure(functions) {
  const findings = [];
  const add = (code, message) => findings.push({ severity: "error", code, message });
  if (!Array.isArray(functions)) {
    add("ANON_RPC_SNAPSHOT_MISSING", "No se pudo enumerar el inventario de funciones ejecutables por anon.");
  } else {
    for (const fn of functions) {
      const signature = String(fn?.signature ?? "");
      if (!ANON_EXECUTE_ALLOWLIST.has(signature)) {
        add("UNREVIEWED_ANON_RPC", "anon conserva EXECUTE sobre una función no incluida en la lista pública segura: " + (signature || "(firma desconocida)") + ".");
        continue;
      }
      if (fn.securityDefiner !== false) add("ANON_RPC_SECURITY_DEFINER", "La función pública segura " + signature + " no debe ser SECURITY DEFINER.");
      if (fn.volatility !== "i") add("ANON_RPC_NOT_IMMUTABLE", "La función pública " + signature + " debe ser IMMUTABLE y no depender de datos.");
      if (!configHasExpectedSearchPath(fn.functionConfig)) add("ANON_RPC_SEARCH_PATH_UNSAFE", "La función pública " + signature + " no tiene search_path fijo.");
      if (/\b(from|join|insert|update|delete|execute|perform)\b/i.test(String(fn.definition ?? ""))) {
        add("ANON_RPC_DATA_ACCESS", "La función pública " + signature + " contiene acceso a datos u operaciones y no puede permanecer abierta a anon.");
      }
    }
  }
  const errors = findings.length;
  return {
    status: errors ? "failed" : "passed",
    ok: errors === 0,
    checked: "live-supabase-anonymous-rpcs",
    functionsChecked: Array.isArray(functions) ? functions.length : 0,
    errors,
    warnings: 0,
    findings,
  };
}

const EXPECTED_TRANSACTIONAL_RPCS = [
  "persist_app_shared_state_batch(uuid,jsonb)",
  "create_tournament_transaction(uuid,text,jsonb)",
];
const EXPECTED_LEGACY_TRANSACTIONAL_RPCS = [
  "persist_app_shared_state_batch(jsonb)",
  "create_tournament_transaction(text,jsonb)",
];
const LEGACY_ORG_RESOLVER = "private.current_legacy_org_id()";

export function evaluateTransactionalRpcExposure(functions) {
  const findings = [];
  const add = (code, message) => findings.push({ severity: "error", code, message });
  if (!Array.isArray(functions)) {
    add("TRANSACTIONAL_RPC_SNAPSHOT_MISSING", "No se pudo verificar el inventario de RPC transaccionales.");
  } else {
    const bySignature = new Map(functions.map((fn) => [fn?.signature, fn]));
    for (const signature of EXPECTED_TRANSACTIONAL_RPCS) {
      const fn = bySignature.get(signature);
      if (!fn) {
        add("TRANSACTIONAL_RPC_MISSING", `No se encontró la RPC transaccional esperada ${signature}.`);
        continue;
      }
      if (fn.securityDefiner !== false) add("TRANSACTIONAL_RPC_SECURITY_DEFINER", `La RPC ${signature} debe seguir siendo SECURITY INVOKER.`);
      if (!configHasExpectedSearchPath(fn.functionConfig)) add("TRANSACTIONAL_RPC_SEARCH_PATH_UNSAFE", `La RPC ${signature} no tiene search_path fijo public, pg_temp.`);
      if (fn.anonCanExecute !== false) add("TRANSACTIONAL_RPC_ANON_EXECUTE", `El rol anon puede ejecutar ${signature} o no se pudo verificar el permiso.`);
      if (fn.authenticatedCanExecute !== true) add("TRANSACTIONAL_RPC_AUTHENTICATED_EXECUTE", `El rol authenticated no puede ejecutar ${signature} o no se pudo verificar el permiso.`);
      if (fn.serviceRoleCanExecute !== false) add("TRANSACTIONAL_RPC_SERVICE_ROLE_EXECUTE", `El rol service_role tiene EXECUTE inesperado en ${signature} o no se pudo verificar el permiso.`);
      const definition = String(fn.definition ?? "");
      if (!/private\.can_manage_org\s*\(\s*p_organization_id\s*\)/i.test(definition)) add("TRANSACTIONAL_RPC_ORG_MEMBERSHIP_MISSING", `La RPC ${signature} no verifica la membresía de la organización en la base de datos.`);
      if (!/on conflict\s*\(\s*organization_id\s*,\s*state_key\s*\)/i.test(definition)) add("TRANSACTIONAL_RPC_ORG_COMPOSITE_KEY_MISSING", `La RPC ${signature} no persiste usando la clave compuesta de organización y estado.`);
    }

    for (const signature of EXPECTED_LEGACY_TRANSACTIONAL_RPCS) {
      const fn = bySignature.get(signature);
      if (!fn) {
        add("LEGACY_RPC_COMPATIBILITY_MISSING", `Falta el adaptador de compatibilidad para ${signature}.`);
        continue;
      }
      if (fn.securityDefiner !== false) add("LEGACY_RPC_COMPATIBILITY_SECURITY_DEFINER", `El adaptador ${signature} no debe ser SECURITY DEFINER.`);
      if (!configHasExpectedSearchPath(fn.functionConfig)) add("LEGACY_RPC_COMPATIBILITY_SEARCH_PATH", `El adaptador ${signature} no tiene search_path fijo.`);
      if (fn.anonCanExecute !== false) add("LEGACY_RPC_COMPATIBILITY_ANON_EXECUTE", `anon no debe ejecutar el adaptador ${signature}.`);
      if (fn.authenticatedCanExecute !== true) add("LEGACY_RPC_COMPATIBILITY_AUTH_EXECUTE", `authenticated debe poder ejecutar el adaptador ${signature}.`);
      if (fn.serviceRoleCanExecute !== false) add("LEGACY_RPC_COMPATIBILITY_SERVICE_EXECUTE", `service_role no debe ejecutar el adaptador ${signature}.`);
      const definition = String(fn.definition ?? "");
      if (!/private\.current_legacy_org_id\s*\(\s*\)/i.test(definition)) add("LEGACY_RPC_COMPATIBILITY_TENANT_RESOLUTION", `El adaptador ${signature} no resuelve una organización autorizada desde la sesión.`);
      const target = signature.startsWith("persist_app_shared_state_batch")
        ? /public\.persist_app_shared_state_batch\s*\(\s*private\.current_legacy_org_id\s*\(\s*\)\s*,\s*p_entries\s*\)/i
        : /public\.create_tournament_transaction\s*\(\s*private\.current_legacy_org_id\s*\(\s*\)\s*,\s*p_tournament_id\s*,\s*p_entries\s*\)/i;
      if (!target.test(definition)) add("LEGACY_RPC_COMPATIBILITY_DELEGATION", `El adaptador ${signature} no delega en la implementación tenant-aware.`);
    }

    const resolver = bySignature.get(LEGACY_ORG_RESOLVER);
    if (!resolver) {
      add("LEGACY_ORG_RESOLVER_MISSING", "Falta el resolvedor seguro de organización para clientes legacy.");
    } else {
      if (resolver.securityDefiner !== false) add("LEGACY_ORG_RESOLVER_SECURITY_DEFINER", "El resolvedor legacy debe ejecutarse como SECURITY INVOKER.");
      if (!configHasExpectedSearchPath(resolver.functionConfig)) add("LEGACY_ORG_RESOLVER_SEARCH_PATH", "El resolvedor legacy no tiene search_path fijo.");
      if (resolver.anonCanExecute !== false || resolver.authenticatedCanExecute !== true || resolver.serviceRoleCanExecute !== false) add("LEGACY_ORG_RESOLVER_ACL", "El resolvedor legacy debe ser ejecutable sólo por authenticated.");
      const definition = String(resolver.definition ?? "");
      if (!/count\s*\(\s*distinct\s+membership\.organization_id\s*\)/i.test(definition) ||
          !/private\.can_manage_org\s*\(\s*membership\.organization_id\s*\)/i.test(definition) ||
          !/v_organization_count\s*<>\s*1/i.test(definition)) {
        add("LEGACY_ORG_RESOLVER_AMBIGUOUS", "El resolvedor legacy debe exigir exactamente una organización administrable y rechazar contextos ambiguos.");
      }
    }
  }
  const errors = findings.length;
  return {
    status: errors ? "failed" : "passed",
    ok: errors === 0,
    checked: "live-supabase-transactional-rpcs",
    functionsChecked: Array.isArray(functions) ? functions.length : 0,
    errors,
    warnings: 0,
    findings,
  };
}

const PUBLIC_RLS_HELPERS = new Set([
  "can_manage_org(uuid)",
  "can_moderate_org(uuid)",
  "has_org_role(uuid,app_role[])",
  "is_org_member(uuid)",
  "is_superadmin()",
  "match_org_id(uuid)",
  "tournament_category_org_id(uuid)",
]);
const PRIVATE_RLS_HELPERS = new Set([
  "private.can_manage_org(uuid)",
  "private.can_moderate_org(uuid)",
  "private.has_org_role(uuid,app_role[])",
  "private.is_org_member(uuid)",
  "private.is_superadmin()",
  "private.match_org_id(uuid)",
  "private.tournament_category_org_id(uuid)",
]);
const AUTHENTICATED_RPCS = new Set([
  "private.generate_tournament_sessions(uuid,date,integer,integer)",
  "private.lock_match_score(uuid,uuid)",
  "private.record_match_point(uuid,match_side,uuid)",
  "private.undo_last_match_point(uuid)",
]);
const LEGACY_AUTHENTICATED_RPCS = new Set([
  "generate_tournament_sessions(uuid,date,integer,integer)",
  "lock_match_score(uuid,uuid)",
  "record_match_point(uuid,match_side,uuid)",
  "undo_last_match_point(uuid)",
]);
const AUTHENTICATED_BOOTSTRAP_RPCS = new Set([
  "bootstrap_initial_superadmin(text,text)",
]);
const SERVICE_ONLY_RPCS = new Set([
  EXPECTED_SIGNATURE,
  "tournament_org_id(uuid)",
]);

export function evaluateSecurityDefinerExposure(functions) {
  const findings = [];
  const add = (severity, code, message) => findings.push({ severity, code, message });
  if (!Array.isArray(functions)) {
    add("error", "SECDEF_AUDIT_MISSING", "No se pudo enumerar la superficie SECURITY DEFINER del esquema public.");
  } else {
    const seen = new Set();
    const functionSignatures = new Set(functions.map((fn) => typeof fn?.signature === "string" ? fn.signature : ""));
    // The release sequence applies database migrations only after Production is READY.
    // Accept the complete pre-migration state as a warning, but reject partial moves.
    const legacyRlsHelperState =
      [...PUBLIC_RLS_HELPERS].every((signature) => functionSignatures.has(signature)) &&
      [...PRIVATE_RLS_HELPERS].every((signature) => !functionSignatures.has(signature));
    const legacyAuthenticatedRpcState =
      [...LEGACY_AUTHENTICATED_RPCS].every((signature) => functionSignatures.has(signature)) &&
      [...AUTHENTICATED_RPCS].every((signature) => !functionSignatures.has(signature));
    for (const fn of functions) {
      const signature = typeof fn?.signature === "string" ? fn.signature : "";
      if (!signature) {
        add("error", "SECDEF_SIGNATURE_MISSING", "Se encontró una función SECURITY DEFINER sin firma verificable.");
        continue;
      }
      seen.add(signature);
      if (!configHasExpectedSearchPath(fn.functionConfig)) {
        add("error", "SECDEF_SEARCH_PATH_UNSAFE", `La función ${signature} no tiene search_path fijo public, pg_temp.`);
      }

      if (PUBLIC_RLS_HELPERS.has(signature)) {
        if (legacyRlsHelperState) {
          add("warning", "RLS_HELPER_MIGRATION_PENDING", `La función auxiliar RLS ${signature} sigue en public; aplicar la migración de traslado después de verificar Production.`);
        } else {
          add("error", "RLS_HELPER_STILL_PUBLIC", `La función auxiliar RLS ${signature} sigue en public mientras la migración privada está aplicada o incompleta.`);
        }
      } else if (PRIVATE_RLS_HELPERS.has(signature)) {
        if (fn.anonCanExecute !== true || fn.authenticatedCanExecute !== true || fn.serviceRoleCanExecute !== true) {
          add("error", "RLS_HELPER_EXECUTE_CHANGED", `La función auxiliar RLS ${signature} perdió un permiso requerido por las políticas actuales.`);
        }
      } else if (LEGACY_AUTHENTICATED_RPCS.has(signature)) {
        if (legacyAuthenticatedRpcState) {
          add("warning", "MATCH_RPC_MIGRATION_PENDING", `La implementación privilegiada ${signature} sigue en public; aplicar el traslado a private después de verificar Production.`);
        } else {
          add("error", "MATCH_RPC_STILL_PUBLIC", `La implementación privilegiada ${signature} sigue en public mientras la migración privada está aplicada o incompleta.`);
        }
      } else if (AUTHENTICATED_RPCS.has(signature)) {
        if (fn.anonCanExecute !== false || fn.authenticatedCanExecute !== true || fn.serviceRoleCanExecute !== true) {
          add("error", "AUTHENTICATED_RPC_ACL_CHANGED", `Los permisos esperados de la RPC autenticada ${signature} cambiaron.`);
        }
      } else if (AUTHENTICATED_BOOTSTRAP_RPCS.has(signature)) {
        if (fn.anonCanExecute !== false || fn.authenticatedCanExecute !== true || fn.serviceRoleCanExecute !== false) {
          add("error", "AUTHENTICATED_BOOTSTRAP_RPC_ACL_CHANGED", `El bootstrap ${signature} debe ser ejecutable sólo por authenticated.`);
        }
      } else if (SERVICE_ONLY_RPCS.has(signature)) {
        if (fn.anonCanExecute !== false || fn.authenticatedCanExecute !== false || fn.serviceRoleCanExecute !== true) {
          add("error", "SERVICE_ONLY_RPC_ACL_CHANGED", `La RPC de servicio ${signature} tiene permisos de ejecución inesperados.`);
        }
      } else {
        if (fn.anonCanExecute === true || fn.authenticatedCanExecute === true) {
          add("error", "UNEXPECTED_SECURITY_DEFINER_EXECUTE", `La función SECURITY DEFINER ${signature} no está en la lista revisada y es ejecutable por un rol público.`);
        } else {
          add("warning", "UNREVIEWED_SECURITY_DEFINER_FUNCTION", `La función SECURITY DEFINER ${signature} no está en la lista revisada; requiere revisión humana.`);
        }
      }
    }

    for (const signature of [...PRIVATE_RLS_HELPERS, ...AUTHENTICATED_RPCS, ...AUTHENTICATED_BOOTSTRAP_RPCS, ...SERVICE_ONLY_RPCS]) {
      if (!seen.has(signature)) {
        if (legacyRlsHelperState && PRIVATE_RLS_HELPERS.has(signature)) continue;
        if (legacyAuthenticatedRpcState && AUTHENTICATED_RPCS.has(signature)) continue;
        add("error", "EXPECTED_SECURITY_DEFINER_FUNCTION_MISSING", `No se encontró la función SECURITY DEFINER esperada ${signature} en los esquemas auditados.`);
      }
    }
  }

  const errors = findings.filter((item) => item.severity === "error").length;
  const warnings = findings.filter((item) => item.severity === "warning").length;
  return { status: errors ? "failed" : warnings ? "warning" : "passed", ok: errors === 0, errors, warnings, findings };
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
      checked: "live-supabase",
      errors: 1,
      findings: [{
        severity: "error",
        code: "SUPABASE_URL_INVALID",
        message: error.message,
      }],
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
      maxBuffer: 1024 * 1024,
      windowsHide: true,
      // Credentials stay in environment variables, never in process arguments or logs.
      env: { ...process.env, ...connectionEnv },
    },
  );

  if (result.error || result.status !== 0) {
    // Classify stderr internally but never print it: it may contain connection details.
    const finding = classifyConnectionFailure(result.stderr, result.error?.code);
    printReport({
      status: "failed",
      ok: false,
      checked: "live-supabase",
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
      checked: "live-supabase",
      errors: 1,
      findings: [{ severity: "error", code: "SUPABASE_INVALID_RESPONSE", message: "Supabase no devolvió un resultado interpretable; auditoría incompleta." }],
    });
    process.exitCode = 2;
    return;
  }

  const targetSnapshot = snapshot?.target ?? snapshot;
  const report = evaluateSupabaseRpcAudit(targetSnapshot);
  const exposureReport = evaluateSecurityDefinerExposure(snapshot?.securityDefinerFunctions);
  const transactionalReport = evaluateTransactionalRpcExposure(snapshot?.transactionalRpcs);
  const anonymousRpcReport = evaluatePublicAnonRpcExposure(snapshot?.anonymousFunctions);
  report.findings.push(...exposureReport.findings, ...transactionalReport.findings, ...anonymousRpcReport.findings);
  const allowKnownBaseline = resolveAllowKnownStage7Baseline(
    process.env.SUPABASE_AUDIT_ALLOW_KNOWN_BASELINE,
    snapshot?.stage7SecurityApplied,
  );
  applyKnownStage7Baseline(report.findings, allowKnownBaseline);
  report.errors = report.findings.filter((item) => item.severity === "error").length;
  report.warnings = report.findings.filter((item) => item.severity === "warning").length;
  report.anonymousFunctionsChecked = anonymousRpcReport.functionsChecked;
  report.stage7SecurityApplied = snapshot?.stage7SecurityApplied === true;
  report.ok = report.errors === 0;
  report.status = report.errors ? "failed" : report.warnings ? "warning" : "passed";
  report.securityDefinerFunctionsChecked = Array.isArray(snapshot?.securityDefinerFunctions)
    ? snapshot.securityDefinerFunctions.length
    : 0;
  report.transactionalRpcsChecked = transactionalReport.functionsChecked;
  printReport(report);
  if (!report.ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(() => {
    console.error("La auditoría en vivo de Supabase no pudo completarse.");
    process.exitCode = 2;
  });
}
