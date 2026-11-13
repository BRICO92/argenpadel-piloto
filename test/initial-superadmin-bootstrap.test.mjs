import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const edge = await readFile("supabase/functions/initial-superadmin-bootstrap-link/index.ts", "utf8");
const page = await readFile("app/admin/primer-acceso/page.tsx", "utf8");
const login = await readFile("app/admin/login/page.tsx", "utf8");
const bootstrapSql = await readFile("supabase/migrations/20261110060000_bootstrap_initial_superadmin.sql", "utf8");

test("first-superadmin invitation requires a high-entropy server secret and exact allowlisted email", () => {
  assert.match(edge, /INITIAL_SUPERADMIN_SETUP_TOKEN/);
  assert.match(edge, /safeEqual\(/);
  assert.match(edge, /BOOTSTRAP_EMAIL = "briancoceresf@gmail\.com"/);
  assert.match(edge, /auth\.admin\.generateLink/);
  assert.match(edge, /properties\?\.hashed_token/);
  assert.match(edge, /isAllowedOrigin\(requestOrigin\)/);
  assert.match(edge, /"Access-Control-Allow-Origin": origin/);
  assert.doesNotMatch(edge, /"Access-Control-Allow-Origin": "\*"/);
});

test("initial bootstrap link can only be generated while Auth and tenant tables are pristine", () => {
  assert.match(edge, /organizationsCount/);
  assert.match(edge, /membersCount/);
  assert.match(edge, /usersPage\.users\.length > 1/);
  assert.match(edge, /magiclink/);
});

test("initial access UI sends the secret only in a request header and never stores it", () => {
  assert.match(page, /x-bootstrap-token/);
  assert.match(page, /functions\.invoke\("initial-superadmin-bootstrap-link"/);
  assert.doesNotMatch(page, /localStorage|sessionStorage|SUPABASE_SERVICE_ROLE_KEY/i);
  assert.match(page, /mailto:/);
  assert.match(login, /href="\/admin\/primer-acceso"/);
});


test("successful bootstrap response includes the validated CORS origin", () => {
  assert.match(edge, /delivery: "manual_link",[\s\S]*?\}, 200, requestOrigin\);/);
});

test("initial superadmin bootstrap creates the required profile before organization membership", () => {
  const profileInsert = bootstrapSql.indexOf("INSERT INTO public.profiles");
  const membershipInsert = bootstrapSql.indexOf("INSERT INTO public.organization_members");
  assert.ok(profileInsert >= 0, "bootstrap must provision public.profiles");
  assert.ok(membershipInsert > profileInsert, "profile must exist before the membership FK is checked");
  assert.match(bootstrapSql, /ON CONFLICT \(id\) DO NOTHING/);
});
