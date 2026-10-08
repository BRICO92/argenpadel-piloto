import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("admin routes require the explicit admin role", async () => {
  const files = [
    "app/admin/canchas/page.tsx",
    "app/admin/finanzas/page.tsx",
    "app/admin/operacion-pro/page.tsx",
  ];
  for (const file of files) {
    const source = await readFile(file, "utf8");
    assert.match(source, /hasAdminRole\(user\)/, file);
    assert.match(source, /\/admin\/login\?error=forbidden/, file);
  }
});

test("admin login rejects authenticated users without admin role", async () => {
  const source = await readFile("app/admin/login/page.tsx", "utf8");
  assert.match(source, /hasAdminRole\(data\.user\)/);
  assert.match(source, /supabase\.auth\.signOut\(\{\s*scope:\s*"local"\s*\}\)/);
  assert.match(source, /no tiene permisos de administración/);
});
