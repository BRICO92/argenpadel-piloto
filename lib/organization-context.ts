import { supabase } from "./supabase";
import { resolveUniqueManagedOrganization } from "./organization-context-guards.mjs";

export type ManagedOrganizationContext = {
  userId: string;
  organizationId: string;
  role: "club_admin" | "superadmin";
};

/**
 * Resolve tenant context from the authenticated Supabase identity and the
 * database-backed organization membership. Fails closed when auth, membership,
 * or tenant selection is ambiguous. Local storage is never an authority.
 */
export async function resolveManagedOrganizationContext(): Promise<ManagedOrganizationContext> {
  if (!supabase) {
    throw new Error("La conexión segura con Supabase no está habilitada.");
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error("No se pudo verificar la sesión del usuario.");
  const user = authData.user;
  if (!user?.id) throw new Error("Se requiere una sesión autenticada.");

  const { data: memberships, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id,role")
    .eq("user_id", user.id)
    .in("role", ["club_admin", "superadmin"]);

  if (membershipError) {
    throw new Error("No se pudo verificar la membresía de la organización.");
  }

  const membership = resolveUniqueManagedOrganization(memberships);
  return {
    userId: user.id,
    organizationId: membership.organizationId,
    role: membership.role,
  };
}
