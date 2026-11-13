import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSupabaseRlsAudit, resolveAllowKnownBaseline } from "./audit-supabase-rls.mjs";

const table = (overrides = {}) => ({
  schema: "public",
  table: "example",
  rlsEnabled: true,
  forceRls: false,
  privileges: {
    anon: { select: false, insert: false, update: false, delete: false, truncate: false, references: false, trigger: false, maintain: false },
    authenticated: { select: true, insert: true, update: true, delete: true },
  },
  policyCount: 1,
  policies: [{ name: "example_owner_select", command: "SELECT" }],
  ...overrides,
});

test("aprueba tabla accesible con RLS y políticas verificables", () => {
  const report = evaluateSupabaseRlsAudit({ tables: [table()] });
  assert.equal(report.ok, true);
  assert.equal(report.status, "passed");
  assert.equal(report.tablesChecked, 1);
});

test("falla si una tabla con permisos públicos no tiene RLS", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({ rlsEnabled: false })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "PUBLIC_TABLE_WITHOUT_RLS"));
});

test("avisa cuando RLS está deshabilitado pero no hay permisos directos públicos", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      rlsEnabled: false,
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: false, insert: false, update: false, delete: false },
      },
    })],
  });
  assert.equal(report.ok, true);
  assert.equal(report.status, "warning");
  assert.ok(report.findings.some((item) => item.code === "RLS_DISABLED_NO_PUBLIC_GRANT"));
});

test("clasifica sin políticas y sin grants como acceso restringido, no como fallo", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      policyCount: 0,
      policies: [],
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: false, insert: false, update: false, delete: false },
      },
    })],
  });
  assert.equal(report.ok, true);
  assert.equal(report.status, "passed");
  assert.ok(report.findings.some((item) => item.code === "RLS_NO_POLICIES_SERVICE_ONLY"));
});

test("avisa si hay grants pero RLS activo sin políticas", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({ policyCount: 0, policies: [] })],
  });
  assert.equal(report.ok, true);
  assert.equal(report.status, "warning");
  assert.ok(report.findings.some((item) => item.code === "RLS_NO_POLICIES_WITH_GRANTS"));
});

test("falla si faltan los detalles de la superficie a auditar", () => {
  const report = evaluateSupabaseRlsAudit({});
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "RLS_SNAPSHOT_MISSING"));
});

test("no considera suficiente una lista de políticas que no puede inspeccionar", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({ policies: null })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "RLS_POLICY_DETAILS_MISSING"));
});

test("falla si anon puede leer directamente el estado compartido", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "app_shared_state",
      privileges: {
        anon: { select: true, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: false },
      },
      policies: [{
        name: "app_shared_state_read",
        command: "SELECT",
        roles: "{anon,authenticated}",
        using: "state_key <> 'recurring_bookings'",
      }],
    })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "SHARED_STATE_ANON_READ_ALLOWED"));
  assert.ok(report.findings.some((item) => item.code === "SHARED_STATE_AUTH_READ_NOT_ADMIN_SCOPED"));
});

test("acepta app_shared_state sin lectura anon y con lectura autenticada solo admin", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "app_shared_state",
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: false },
      },
      policies: [{
        name: "app_shared_state_read_admin",
        command: "SELECT",
        roles: "{authenticated}",
        using: "(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'",
      }],
    })],
  });
  assert.equal(report.ok, true);
  assert.equal(report.status, "passed");
});


test("rechaza una policy que menciona admin pero niega el rol", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "app_shared_state",
      policies: [{
        name: "app_shared_state_read_not_admin",
        command: "SELECT",
        roles: "{authenticated}",
        using: "((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') <> 'admin'",
      }],
    })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "SHARED_STATE_AUTH_READ_NOT_ADMIN_SCOPED"));
});

test("rechaza una policy ALL amplia porque también habilita SELECT", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "app_shared_state",
      policies: [{
        name: "app_shared_state_manage_all",
        command: "ALL",
        roles: "{authenticated}",
        using: "true",
      }],
    })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "SHARED_STATE_AUTH_READ_NOT_ADMIN_SCOPED"));
});

test("acepta la expresión PostgreSQL real con casts de texto y claim admin positivo", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "app_shared_state",
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: false },
      },
      policies: [{
        name: "app_shared_state_read_admin",
        command: "SELECT",
        roles: "{authenticated}",
        using: "(((( SELECT auth.jwt() AS jwt) -> 'app_metadata'::text) ->> 'role'::text) = 'admin'::text)",
      }],
    })],
  });
  assert.equal(report.ok, true);
  assert.equal(report.status, "passed");
});

test("acepta lectura autenticada limitada por membresía administrativa de la organización", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "app_shared_state",
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{
        name: "app_shared_state_org_admin_read",
        command: "SELECT",
        roles: "{authenticated}",
        using: "( SELECT private.can_manage_org(organization_id) AS can_manage_org)",
      }],
    })],
  });
  assert.equal(report.ok, true);
  assert.equal(report.status, "passed");
});

test("rechaza una política tenant que amplía el acceso mediante OR", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "app_shared_state",
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{
        name: "app_shared_state_org_admin_read",
        command: "SELECT",
        roles: "{authenticated}",
        using: "private.can_manage_org(organization_id) OR true",
      }],
    })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "SHARED_STATE_AUTH_READ_NOT_ADMIN_SCOPED"));
});


test("falla si anon conserva permisos directos de escritura en tablas operativas", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "tournaments",
      privileges: {
        anon: { select: true, insert: true, update: true, delete: true, truncate: false, references: false, trigger: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
    })],
  });
  assert.equal(report.ok, false);
  assert.equal(
    report.findings.filter((item) => item.code === "ANON_TABLE_WRITE_PRIVILEGE").length,
    3,
  );
});

test("permite únicamente INSERT anónimo en las tablas públicas de métricas de anuncios", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "banner_clicks",
      privileges: {
        anon: { select: false, insert: true, update: false, delete: false, truncate: false, references: false, trigger: false, maintain: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
    })],
  });
  assert.equal(report.ok, true);
  assert.equal(report.findings.some((item) => item.code === "ANON_TABLE_WRITE_PRIVILEGE"), false);
});

test("rechaza UPDATE anónimo incluso en las tablas públicas de métricas", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "banner_impressions",
      privileges: {
        anon: { select: true, insert: true, update: true, delete: false, truncate: false, references: false, trigger: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
    })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "ANON_TABLE_WRITE_PRIVILEGE"));
});


test("audita grants de escritura en vistas sin tratarlas como tablas con RLS deshabilitado", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "public_player_ranking",
      relationKind: "v",
      securityInvoker: true,
      rlsEnabled: false,
      privileges: {
        anon: { select: true, insert: true, update: false, delete: false, truncate: false, references: false, trigger: false },
        authenticated: { select: true, insert: false, update: false, delete: false },
      },
    })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "ANON_TABLE_WRITE_PRIVILEGE"));
  assert.equal(report.findings.some((item) => item.code === "PUBLIC_TABLE_WITHOUT_RLS"), false);
});

test("rechaza SELECT y UPDATE anónimos sobre secuencias, incluida auditoría", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [],
    sequences: [
      { sequence: "audit_logs_id_seq", privileges: { anon: { select: true, usage: true, update: true } } },
      { sequence: "banner_clicks_id_seq", privileges: { anon: { select: true, usage: true, update: false } } },
    ],
  });
  assert.equal(report.ok, false);
  assert.equal(report.findings.filter((item) => item.code === "ANON_SEQUENCE_PRIVILEGE").length, 4);
});

test("permite sólo USAGE anónimo en las secuencias de métricas", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [],
    sequences: [
      { sequence: "banner_clicks_id_seq", privileges: { anon: { select: false, usage: true, update: false } } },
      { sequence: "banner_impressions_id_seq", privileges: { anon: { select: false, usage: true, update: false } } },
    ],
  });
  assert.equal(report.ok, true);
  assert.equal(report.findings.some((item) => item.code === "ANON_SEQUENCE_PRIVILEGE"), false);
});

test("rechaza UPDATE anónimo incluso en la secuencia pública de métricas", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [],
    sequences: [
      { sequence: "banner_impressions_id_seq", privileges: { anon: { select: false, usage: true, update: true } } },
    ],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "ANON_SEQUENCE_PRIVILEGE"));
});

test("falla si anon conserva MAINTAIN sobre tablas públicas", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "tournaments",
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false, truncate: false, references: false, trigger: false, maintain: true },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
    })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "ANON_TABLE_WRITE_PRIVILEGE" && item.message.includes("MAINTAIN")));
});

test("rechaza SELECT anónimo sobre tablas privadas aunque RLS tenga políticas administrativas", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "audit_logs",
      privileges: {
        anon: { select: true, insert: false, update: false, delete: false, truncate: false, references: false, trigger: false, maintain: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
    })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "ANON_TABLE_READ_PRIVILEGE"));
});

test("detecta privilegios por defecto anon/PUBLIC en tablas y secuencias futuras", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [],
    sequences: [],
    defaultPrivileges: [
      { objectType: "r", grantee: "anon", privilege: "MAINTAIN" },
      { objectType: "S", grantee: "anon", privilege: "UPDATE" },
      { objectType: "r", grantee: "PUBLIC", privilege: "SELECT" },
    ],
  });
  assert.equal(report.ok, false);
  assert.equal(report.findings.filter((item) => item.code === "ANON_DEFAULT_PRIVILEGE").length, 3);
});

test("acepta un esquema público sin privilegios por defecto para anon/PUBLIC", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [],
    sequences: [],
    defaultPrivileges: [],
  });
  assert.equal(report.ok, true);
  assert.equal(report.defaultPrivilegesChecked, 0);
});

test("rechaza vistas con privilegios de propietario cuando anon o authenticated pueden leerlas", () => {
  for (const role of ["anon", "authenticated"]) {
    const privileges = {
      anon: { select: false, insert: false, update: false, delete: false },
      authenticated: { select: false, insert: false, update: false, delete: false },
    };
    privileges[role].select = true;
    const report = evaluateSupabaseRlsAudit({
      tables: [table({
        table: `owner_rights_view_${role}`,
        relationKind: "v",
        securityInvoker: false,
        privileges,
      })],
      sequences: [],
      defaultPrivileges: [],
    });
    assert.equal(report.ok, false);
    assert.ok(report.findings.some((item) => item.code === "PUBLIC_VIEW_SECURITY_DEFINER"));
  }
});

test("acepta vistas SECURITY DEFINER deliberadamente cerradas a los roles de la API", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "closed_owner_rights_view",
      relationKind: "v",
      securityInvoker: false,
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: false, insert: false, update: false, delete: false },
      },
    })],
    sequences: [],
    defaultPrivileges: [],
  });
  assert.equal(report.ok, true);
  assert.equal(report.findings.some((item) => item.code === "PUBLIC_VIEW_SECURITY_DEFINER"), false);
});

test("acepta vistas públicas configuradas con security_invoker", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({ table: "safe_public_view", relationKind: "v", securityInvoker: true })],
    sequences: [],
    defaultPrivileges: [],
  });
  assert.equal(report.ok, true);
  assert.equal(report.findings.some((item) => item.code === "PUBLIC_VIEW_SECURITY_DEFINER"), false);
});

test("clasifica defaults del rol administrado por Supabase como advertencia no editable por postgres", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [],
    sequences: [],
    defaultPrivileges: [
      { owner: "supabase_admin", objectType: "r", grantee: "anon", privilege: "MAINTAIN" },
      { owner: "supabase_admin", objectType: "f", grantee: "anon", privilege: "EXECUTE" },
    ],
  });
  assert.equal(report.ok, true);
  assert.equal(report.status, "warning");
  assert.ok(report.findings.some((item) => item.code === "PLATFORM_MANAGED_DEFAULT_PRIVILEGE"));
});

test("marca las lecturas crudas conocidas como advertencia sólo antes de tenant-scope", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [
      table({
        table: "app_shared_state",
        privileges: {
          anon: { select: true, insert: false, update: false, delete: false, truncate: false, references: false, trigger: false, maintain: false },
          authenticated: { select: true, insert: true, update: true, delete: true },
        },
        policies: [{
          name: "app_shared_state_read",
          command: "SELECT",
          roles: "{anon,authenticated}",
          using: "state_key <> 'recurring_bookings'",
        }],
      }),
      table({
        table: "gallery_photos",
        privileges: {
          anon: { select: true, insert: false, update: false, delete: false, truncate: false, references: false, trigger: false, maintain: false },
          authenticated: { select: true, insert: false, update: false, delete: false },
        },
        policies: [{ name: "gallery_public_read", command: "SELECT", roles: "{anon,authenticated}", using: "active = true" }],
      }),
    ],
  }, { allowKnownBaseline: true });
  assert.equal(report.ok, true);
  assert.equal(report.status, "warning");
  assert.equal(report.findings.filter((item) => item.severity === "warning" && ["SHARED_STATE_ANON_READ_ALLOWED", "SHARED_STATE_AUTH_READ_NOT_ADMIN_SCOPED", "ANON_TABLE_READ_PRIVILEGE", "GALLERY_DIRECT_READ_EXPOSED"].includes(item.code)).length >= 3, true);
});

test("no tolera lecturas crudas después de aplicar tenant-scope", () => {
  assert.equal(resolveAllowKnownBaseline("true", false), true);
  assert.equal(resolveAllowKnownBaseline("true", true), false);
  assert.equal(resolveAllowKnownBaseline("false", false), false);
});

test("detecta lectura directa de tablas con datos personales o de contacto", () => {
  for (const name of ["organizations", "profiles", "sponsors"]) {
    const report = evaluateSupabaseRlsAudit({
      tables: [table({
        table: name,
        privileges: {
          anon: { select: true, insert: false, update: false, delete: false },
          authenticated: { select: true, insert: false, update: false, delete: false },
        },
        policies: [{ name: "legacy_public_read", command: "SELECT", roles: "{anon,authenticated}", using: "is_active = true" }],
      })],
    }, { allowKnownBaseline: true });
    assert.equal(report.ok, true, name);
    assert.ok(report.findings.some((item) => item.code === "SENSITIVE_TABLE_READ_PRIVILEGE" && item.severity === "warning"), name);
  }
});

test("tournaments requiere lectura autenticada limitada a la organización", () => {
  const unsafe = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "tournaments",
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{ name: "tournament_public_read", command: "SELECT", roles: "{anon,authenticated}", using: "status <> 'DRAFT'" }],
    })],
  }, { allowKnownBaseline: true });
  assert.equal(unsafe.ok, true);
  assert.ok(unsafe.findings.some((item) => item.code === "TOURNAMENT_RAW_READ_NOT_TENANT_SCOPED" && item.severity === "warning"));

  const safe = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "tournaments",
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{ name: "tournaments_org_manage_read", command: "SELECT", roles: "{authenticated}", using: "private.can_manage_org(organization_id)" }],
    })],
  });
  assert.equal(safe.ok, true);
  assert.equal(safe.findings.some((item) => item.code === "TOURNAMENT_RAW_READ_NOT_TENANT_SCOPED"), false);
});

test("el baseline permite advertir grants anónimos legacy hasta el cierre Stage 7", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "ad_spots",
      privileges: {
        anon: { select: true, insert: true, update: true, delete: true, truncate: false, references: false, trigger: false, maintain: true },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{ name: "legacy_public_policy", command: "ALL", roles: "{anon,authenticated}", using: "true", withCheck: "true" }],
    })],
    sequences: [],
    defaultPrivileges: [],
  }, { allowKnownBaseline: true });
  assert.equal(report.ok, true);
  assert.ok(report.findings.some((item) => item.code === "ANON_TABLE_WRITE_PRIVILEGE" && item.severity === "warning"));
});

test("sin baseline los grants anónimos legacy vuelven a ser errores", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "ad_spots",
      privileges: {
        anon: { select: true, insert: true, update: true, delete: true, truncate: false, references: false, trigger: false, maintain: true },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{ name: "legacy_public_policy", command: "ALL", roles: "{anon,authenticated}", using: "true", withCheck: "true" }],
    })],
    sequences: [],
    defaultPrivileges: [],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "ANON_TABLE_WRITE_PRIVILEGE" && item.severity === "error"));
});
