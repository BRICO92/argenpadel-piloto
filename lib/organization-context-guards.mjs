const MANAGER_ROLES = new Set(["club_admin", "superadmin"]);

/**
 * Resolve a single organization the signed-in user is allowed to manage.
 * Never infer an organization from local storage, tournament metadata, or a
 * user-editable JWT claim. Multiple organizations require an explicit
 * organization selector before this helper can be used.
 */
export function resolveUniqueManagedOrganization(memberships) {
  if (!Array.isArray(memberships)) {
    throw new Error("No se pudo verificar la membresía de la organización.");
  }

  const managed = new Map();
  for (const membership of memberships) {
    const organizationId = String(membership?.organization_id ?? "").trim();
    const role = String(membership?.role ?? "");
    if (!organizationId || !MANAGER_ROLES.has(role)) continue;
    managed.set(organizationId, role);
  }

  if (managed.size === 0) {
    throw new Error("El usuario no tiene una membresía administrativa activa en una organización.");
  }
  if (managed.size > 1) {
    throw new Error("El usuario administra más de una organización. Debe seleccionar una organización explícitamente.");
  }

  const [organizationId, role] = managed.entries().next().value;
  return { organizationId, role };
}
