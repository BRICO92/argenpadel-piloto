import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("admin routes authorize through database-backed organization membership", async () => {
  const files = [
    "app/admin/canchas/page.tsx",
    "app/admin/finanzas/page.tsx",
    "app/admin/operacion-pro/page.tsx",
  ];
  for (const file of files) {
    const source = await readFile(file, "utf8");
    assert.match(source, /resolveManagedOrganizationContext\(\)/, file);
    assert.match(source, /\/admin\/login\?error=forbidden/, file);
    assert.doesNotMatch(source, /hasAdminRole\(user\)|app_metadata\.role/, file);
  }
});

test("admin login accepts only an active database-backed manager membership", async () => {
  const source = await readFile("app/admin/login/page.tsx", "utf8");
  assert.match(source, /resolveManagedOrganizationContext\(\)/);
  assert.match(source, /supabase\.auth\.signOut\(\{\s*scope:\s*"local"\s*\}\)/);
  assert.match(source, /membresía administrativa activa/);
  assert.doesNotMatch(source, /hasAdminRole\(/);
});
