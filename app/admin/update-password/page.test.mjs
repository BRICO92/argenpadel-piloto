import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("auth callback exchanges PKCE codes and verifies invite/recovery token hashes", async () => {
  const source = await readFile("app/auth/callback/page.tsx", "utf8");
  assert.match(source, /exchangeCodeForSession\(code\)/);
  assert.match(source, /verifyOtp\(/);
  assert.match(source, /allowedOtpTypes.*invite.*recovery/s);
  assert.match(source, /getUser\(\)/);
  assert.match(source, /router\.replace\("\/admin\/update-password"\)/);
  assert.match(source, /inválido, venció o ya fue utilizado/);
  assert.doesNotMatch(source, /service_role|SUPABASE_SERVICE_ROLE_KEY|app_metadata/);
});

test("invite callback reports disabled auth without pretending the invitation succeeded", async () => {
  const source = await readFile("app/auth/callback/page.tsx", "utf8");
  assert.match(source, /if \(!supabase\)/);
  assert.match(source, /autenticación todavía no está habilitada/);
});

test("password creation requires a verified session but does not grant admin privileges", async () => {
  const source = await readFile("app/admin/update-password/page.tsx", "utf8");
  assert.match(source, /client\.auth\.getUser\(\)/);
  assert.match(source, /updateUser\(\{ password \}\)/);
  assert.match(source, /password\.length < 12/);
  assert.match(source, /password !== confirmation/);
  assert.match(source, /signOut\(\{ scope: "local" \}\)/);
  assert.doesNotMatch(source, /hasAdminRole|updateUser\(\{[^}]*app_metadata/);
  assert.match(source, /no activa permisos de administración/);
});

test("password recovery redirects through the auth callback", async () => {
  const source = await readFile("app/admin/login/page.tsx", "utf8");
  assert.match(source, /redirectTo: `\$\{window\.location\.origin\}\/auth\/callback`/);
});
