import { supabase } from "./supabase";
import { resolveManagedOrganizationContext } from "./organization-context";
import { assertSafeSharedStateKey } from "./tournament-state-guards";

/**
 * Shared state is tenant data. In cloud mode, every read must be scoped to
 * the authenticated user's database-backed organization membership.
 */
export async function readSharedState<T>(key: string): Promise<T | null> {
  assertSafeSharedStateKey(key);
  if (!supabase) return null;

  const { organizationId } = await resolveManagedOrganizationContext();
  const { data, error } = await supabase
    .from("app_shared_state")
    .select("data")
    .eq("organization_id", organizationId)
    .eq("state_key", key)
    .maybeSingle();

  if (error) throw error;
  return (data?.data as T | null) ?? null;
}

/**
 * Writes cannot infer tenant identity from the payload or browser cache.
 * The organization ID is resolved from the authenticated DB membership.
 */
export async function writeSharedState<T>(key: string, data: T): Promise<boolean> {
  assertSafeSharedStateKey(key);
  if (!supabase) return false;

  const { organizationId } = await resolveManagedOrganizationContext();
  const { error } = await supabase
    .from("app_shared_state")
    .upsert(
      {
        organization_id: organizationId,
        state_key: key,
        data,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,state_key" },
    );

  if (error) throw error;
  return true;
}
