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
    assert.ok(source.includes("resolveManagedOrganizationContext()"), file);
    assert.ok(source.includes("/admin/login?error=forbidden"), file);
    assert.equal(source.includes("hasAdminRole("), false, file);
    assert.equal(source.includes("app_metadata.role"), false, file);
  }
});

test("admin login accepts only an active database-backed manager membership", async () => {
  const source = await readFile("app/admin/login/page.tsx", "utf8");
  assert.ok(source.includes("resolveManagedOrganizationContext()"));
  assert.ok(source.includes('supabase.auth.signOut({ scope: "local" })'));
  assert.ok(source.includes("membresía administrativa activa"));
  assert.equal(source.includes("hasAdminRole("), false);
});

test("shared admin route guard uses the same tenant membership boundary as login", async () => {
  const source = await readFile("app/components/AdminRouteGuard.tsx", "utf8");
  assert.ok(source.includes("resolveManagedOrganizationContext()"));
  assert.ok(source.includes("/admin/login?error=forbidden"));
  assert.equal(source.includes("hasAdminRole"), false);
  assert.equal(source.includes("app_metadata.role"), false);
});


test("initial superadmin bootstrap is exposed only through the verified account and database RPC", async () => {
  const source = await readFile("app/admin/login/page.tsx", "utf8");
  assert.ok(source.includes("briancoceresf@gmail.com"));
  assert.ok(source.includes('supabase.rpc("bootstrap_initial_superadmin"'));
  assert.ok(source.includes("resolveManagedOrganizationContext()"));
  assert.ok(source.includes("organizationName"));
  assert.ok(source.includes("organizationSlug"));
  assert.equal(source.includes("hasAdminRole("), false);
  assert.equal(source.includes("user_metadata"), false);
});

test("production admin routes fail closed when Supabase authentication is not enabled", async () => {
  const source = await readFile("app/components/AdminRouteGuard.tsx", "utf8");
  assert.ok(source.includes('process.env.NODE_ENV !== "production"'));
  assert.ok(source.includes('process.env.NEXT_PUBLIC_ARGENPADEL_E2E_LOCAL_AUTH === "true"'));
  assert.ok(source.includes("supabase === null && localAdminModeAllowed"));
  assert.ok(source.includes("setAuthorized(localAdminModeAllowed)"));
  assert.ok(source.includes("Panel administrativo bloqueado"));
  assert.equal(source.includes("setAuthorized(true);\n      setChecking(false);"), false);
});
