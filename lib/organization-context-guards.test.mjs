import test from "node:test";
import assert from "node:assert/strict";
import { resolveUniqueManagedOrganization } from "./organization-context-guards.mjs";

test("resuelve la organización cuando existe una única membresía de administrador", () => {
  assert.deepEqual(
    resolveUniqueManagedOrganization([{ organization_id: "org-a", role: "club_admin" }]),
    { organizationId: "org-a", role: "club_admin" },
  );
});

test("permite superadmin únicamente cuando su membresía identifica una organización", () => {
  assert.deepEqual(
    resolveUniqueManagedOrganization([{ organization_id: "org-a", role: "superadmin" }]),
    { organizationId: "org-a", role: "superadmin" },
  );
});

test("ignora membresías que no habilitan administración", () => {
  assert.throws(
    () => resolveUniqueManagedOrganization([{ organization_id: "org-a", role: "moderator" }]),
    /no tiene una membresía administrativa/,
  );
});

test("falla cerrado cuando no hay membresías", () => {
  assert.throws(() => resolveUniqueManagedOrganization([]), /no tiene una membresía administrativa/);
  assert.throws(() => resolveUniqueManagedOrganization(null), /verificar la membresía/);
});

test("falla cerrado cuando el usuario administra varias organizaciones", () => {
  assert.throws(
    () => resolveUniqueManagedOrganization([
      { organization_id: "org-a", role: "club_admin" },
      { organization_id: "org-b", role: "club_admin" },
    ]),
    /seleccionar una organización explícitamente/,
  );
});

test("no acepta identificadores vacíos ni roles no administrativos", () => {
  assert.throws(
    () => resolveUniqueManagedOrganization([
      { organization_id: "", role: "club_admin" },
      { organization_id: "org-a", role: "player" },
    ]),
    /no tiene una membresía administrativa/,
  );
});
