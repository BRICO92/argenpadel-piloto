export type AdminRoleUser = {
  app_metadata?: {
    role?: unknown;
  } | null;
} | null | undefined;

export function hasAdminRole(user: AdminRoleUser): boolean {
  return user?.app_metadata?.role === "admin";
}
