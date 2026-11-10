const MANAGER_ROLES = new Set(["club_admin", "superadmin"]);

/**
 * Resolve a single organization the signed-in user is allowed to manage.
 * Never infer an organization from local storage, tournament metadata, or a
 * user-editable JWT claim. Multiple organizations require an explicit
 * organization selector before this helper can be used.
 */
export function resolveUniqueManagedOrganization(memberships: unknown) {
  if (!Array.isArray(memberships)) {
    throw new Error("No se pudo verificar la membresía de la organización.");
  }

  const managed = new Map<string, "club_admin" | "superadmin">();
  for (const membership of memberships) {
    if (!membership || typeof membership !== "object") continue;
    const row = membership as { organization_id?: unknown; role?: unknown };
    const organizationId = String(row.organization_id ?? "").trim();
    const role = String(row.role ?? "");
    if (!organizationId || (role !== "club_admin" && role !== "superadmin")) continue;
    managed.set(organizationId, role);
  }

  if (managed.size === 0) {
    throw new Error("El usuario no tiene una membresía administrativa activa en una organización.");
  }
  if (managed.size > 1) {
    throw new Error("El usuario administra más de una organización. Debe seleccionar una organización explícitamente.");
  }

  const entry = managed.entries().next().value as [string, "club_admin" | "superadmin"] | undefined;
  if (!entry) throw new Error("No se pudo resolver la organización administrada.");
  const [organizationId, role] = entry;
  return { organizationId, role };
}
