import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const edge = await readFile("supabase/functions/superadmin-create-organization/index.ts", "utf8");
const page = await readFile("app/admin/organizaciones/page.tsx", "utf8");
const activation = await readFile("app/auth/activate/page.tsx", "utf8");
const operation = await readFile("app/admin/operacion-pro/page.tsx", "utf8");

test("organization provisioning is restricted to a verified platform superadmin", () => {
  assert.match(edge, /auth\.getUser\(\)/);
  assert.match(edge, /email_confirmed_at/);
  assert.match(edge, /\.eq\("role",\s*"superadmin"\)/);
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edge, /"Access-Control-Allow-Origin": origin/);
  assert.doesNotMatch(edge, /"Access-Control-Allow-Origin": "\*"/);
  assert.ok(edge.includes("8009\\.vercel\\.app"));
  assert.match(edge, /isAllowedOrigin\(requestOrigin, configuredSiteOrigin\)/);
  assert.match(edge, /url\.protocol !== "https:"[\s\S]*origin === configuredSiteOrigin/);
  assert.doesNotMatch(page, /SUPABASE_SERVICE_ROLE_KEY/);
});

test("organization invitation uses a generated hashed token instead of the scanner-prone default invite URL", () => {
  assert.match(edge, /admin\.generateLink\(/);
  assert.match(edge, /properties\?\.hashed_token/);
  assert.match(edge, /token_hash/);
  assert.match(edge, /delivery:\s*"manual_link"/);
  assert.match(edge, /type:\s*"magiclink"/);
  assert.match(edge, /resendInvitation === true/);
  assert.match(edge, /eq\("organization_id", existingOrg.id\)/);
  assert.match(page, /resendInvitation: true/);
  assert.match(edge, /\.in\("role",\s*\["club_admin",\s*"superadmin"\]\)/);
  assert.doesNotMatch(edge, /inviteUserByEmail/);
});

test("new organization and first club administrator are created together with compensating cleanup", () => {
  assert.match(edge, /from\("organizations"\)[\s\S]*?\.insert\(/);
  assert.match(edge, /from\("profiles"\)[\s\S]*?\.upsert\(/);
  assert.match(edge, /createdProfile/);
  assert.match(edge, /from\("organization_members"\)[\s\S]*?\.insert\(/);
  assert.match(edge, /deleteUser\(userId\)/);
  assert.match(edge, /organizations"\)\.delete\(\)/);
  assert.match(edge, /role:\s*"club_admin"/);
});

test("activation waits for an explicit human click before consuming the one-time token", () => {
  assert.match(activation, /onClick=\{activate\}/);
  assert.match(activation, /verifyOtp\(\{\s*token_hash:\s*tokenHash,\s*type:\s*activationType/);
  const effect = activation.slice(activation.indexOf("useEffect("), activation.indexOf("const activate = async"));
  assert.doesNotMatch(effect, /verifyOtp/);
});

test("superadmin UI creates a club and prepares an email draft without exposing privileged credentials", () => {
  assert.match(page, /resolveManagedOrganizationContext/);
  assert.match(page, /context\.role !== "superadmin"/);
  assert.match(page, /functions\.invoke\("superadmin-create-organization"/);
  assert.match(page, /mailto:/);
  assert.match(page, /activationUrl/);
  assert.doesNotMatch(page, /service_role|SUPABASE_SERVICE_ROLE_KEY/i);
  assert.match(operation, /href="\/admin\/organizaciones"/);
});


test("failed provisioning never deletes an existing Auth account", () => {
  assert.match(edge, /const createdAuthUser = activationType === "invite"/);
  assert.equal((edge.match(/if \(createdAuthUser\) await adminClient\.auth\.admin\.deleteUser\(userId\)/g) || []).length, 2);
  assert.doesNotMatch(edge, /(?<!if \(createdAuthUser\) )await adminClient\.auth\.admin\.deleteUser\(userId\)/);
});
