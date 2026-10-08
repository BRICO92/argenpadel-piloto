export function hasAdminRole(user) {
  if (!user || typeof user !== "object") return false;
  const metadata = user.app_metadata;
  return Boolean(metadata && typeof metadata === "object" && metadata.role === "admin");
}
