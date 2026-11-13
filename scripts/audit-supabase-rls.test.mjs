import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSupabaseRlsAudit, resolveAllowKnownBaseline } from "./audit-supabase-rls.mjs";

const table = (overrides = {}) => ({
  schema: "public",
  table: "example",
  rlsEnabled: true,
  forceRls: false,
  privileges: {
    anon: { select: false, insert: false, update: false, delete: false },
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

test("falla si anon puede leer el estado operativo crudo", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "app_shared_state",
      privileges: {
        anon: { select: true, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{ name: "legacy_shared_read", command: "SELECT", roles: ["anon", "authenticated"], using: "state_key <> 'recurring_bookings'" }],
    })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "RAW_TENANT_DATA_READ_EXPOSED"));
});

test("permite advertir el baseline conocido sin ocultar el hallazgo", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "app_shared_state",
      privileges: {
        anon: { select: true, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{ name: "legacy_shared_read", command: "SELECT", roles: ["anon", "authenticated"], using: "state_key <> 'recurring_bookings'" }],
    })],
  }, { allowKnownBaseline: true });
  assert.equal(report.ok, true);
  assert.equal(report.status, "warning");
  assert.ok(report.findings.some((item) => item.severity === "warning" && item.code === "RAW_TENANT_DATA_READ_EXPOSED"));
});

test("falla si gallery_photos es legible directamente por anon o authenticated", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "gallery_photos",
      privileges: {
        anon: { select: true, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: false, update: false, delete: false },
      },
      policies: [{ name: "gallery_public_read", command: "SELECT", roles: ["anon", "authenticated"], using: "active = true" }],
    })],
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((item) => item.code === "RAW_TENANT_DATA_READ_EXPOSED"));
});

test("acepta app_shared_state cuando SELECT autenticado exige membresía de la organización", () => {
  const report = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "app_shared_state",
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{ name: "shared_state_org_read", command: "SELECT", roles: ["authenticated"], using: "private.can_manage_org(organization_id)" }],
    })],
  });
  assert.equal(report.ok, true);
  assert.equal(report.findings.some((item) => item.code === "RAW_TENANT_DATA_READ_EXPOSED"), false);
});

test("el baseline temporal sólo se permite antes de aplicar tenant-scope", () => {
  assert.equal(resolveAllowKnownBaseline("true", false), true);
  assert.equal(resolveAllowKnownBaseline("true", true), false);
  assert.equal(resolveAllowKnownBaseline("false", false), false);
  assert.equal(resolveAllowKnownBaseline(undefined, false), false);
});

test("bloquea lecturas directas de organizaciones, perfiles y sponsors", () => {
  for (const name of ["organizations", "profiles", "sponsors"]) {
    const report = evaluateSupabaseRlsAudit({
      tables: [table({
        table: name,
        privileges: {
          anon: { select: true, insert: false, update: false, delete: false },
          authenticated: { select: true, insert: false, update: false, delete: false },
        },
        policies: [{ name: "legacy_public_read", command: "SELECT", roles: ["anon", "authenticated"], using: "is_active = true" }],
      })],
    });
    assert.equal(report.ok, false, name);
    assert.ok(report.findings.some((item) => item.code === "RAW_TENANT_DATA_READ_EXPOSED"), name);
  }
});

test("tournaments públicos sólo admiten lectura autenticada por organización", () => {
  const unsafe = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "tournaments",
      privileges: {
        anon: { select: true, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{ name: "tournament_public_read", command: "SELECT", roles: ["anon", "authenticated"], using: "status <> 'DRAFT'" }],
    })],
  });
  assert.equal(unsafe.ok, false);

  const safe = evaluateSupabaseRlsAudit({
    tables: [table({
      table: "tournaments",
      privileges: {
        anon: { select: false, insert: false, update: false, delete: false },
        authenticated: { select: true, insert: true, update: true, delete: true },
      },
      policies: [{ name: "tournaments_org_manage_read", command: "SELECT", roles: ["authenticated"], using: "private.can_manage_org(organization_id)" }],
    })],
  });
  assert.equal(safe.ok, true);
  assert.equal(safe.findings.some((item) => item.code === "RAW_TENANT_DATA_READ_EXPOSED"), false);
});
