export function hasAdminRole(user: {
  app_metadata?: { role?: unknown } | null;
} | null | undefined): boolean;
