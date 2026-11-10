import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("admin login offers a privacy-preserving password recovery flow", async () => {
  const source = await readFile("app/admin/login/page.tsx", "utf8");
  assert.match(source, /resetPasswordForEmail\(email\.trim\(\)/);
  assert.match(source, /\/admin\/update-password/);
  assert.match(source, /Si existe una cuenta asociada a ese correo/);
  assert.match(source, /Recuperar contraseña/);
  assert.match(source, /signOut\(\{\s*scope:\s*"local"\s*\}\)/);
  assert.doesNotMatch(source, /service_role|SUPABASE_SERVICE_ROLE_KEY/);
});

test("admin password update requires an authenticated admin and a strong matching password", async () => {
  const source = await readFile("app/admin/update-password/page.tsx", "utf8");
  assert.match(source, /hasAdminRole\(user\)/);
  assert.match(source, /updateUser\(\{\s*password\s*\}\)/);
  assert.match(source, /password\.length < 12/);
  assert.match(source, /password !== confirmation/);
  assert.match(source, /signOut\(\{\s*scope:\s*"local"\s*\}\)/);
  assert.match(source, /\/admin\/login/);
});
