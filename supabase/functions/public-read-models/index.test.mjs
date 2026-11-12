import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");

test("public read endpoint uses service role only server-side and exposes no credential", () => {
  assert.match(source, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(source, /createClient\(supabaseUrl, serviceRoleKey/);
  assert.doesNotMatch(source, /Access-Control-Allow-Origin["']?\s*:\s*["']\*["']/);
  assert.doesNotMatch(source, /serviceRoleKey\s*[,}]\s*\}/);
});

test("public read endpoint has strict origin, method, payload and operation allowlists", () => {
  assert.match(source, /isAllowedOrigin\(origin\)/);
  assert.match(source, /req\.method !== "POST"/);
  assert.match(source, /raw\.length > 8192/);
  assert.match(source, /case "organizations"/);\n  assert.match(source, /case "court_availability"/);
  assert.match(source, /case "open_matches"/);
  assert.match(source, /case "gallery"/);
  assert.match(source, /case "tournament"/);
  assert.match(source, /case "archives"/);
  assert.match(source, /default:[\s\S]*Operación pública no permitida/);
  assert.doesNotMatch(source, /body\.table|body\.select|body\.filter|\.rpc\(/);
});

test("gallery and archives are scoped to one active organization and return allowlisted fields", () => {
  assert.match(source, /resolveOrganization\(admin, body\.organizationSlug\)/);
  assert.match(source, /eq\("organization_id", organization\.id\)/);
  assert.match(source, /select\("id,category,title,public_url,created_at"\)/);
  assert.match(source, /select\("id,name,finalized_at,config,champion,fixture,results,knockout_match_count"\)/);
  assert.match(source, /new URL\(url\)\.protocol !== "https:"/);
});

test("tournament reads require the exact organization slug and matching tenant IDs", () => {
  assert.match(source, /resolveOrganization\(admin, body\.organizationSlug\)/);
  assert.match(source, /eq\("organization_id", organization\.id\)/);
  assert.match(source, /registryResult\.data\.organization_id !== stateResult\.data\.organization_id/);
  assert.match(source, /!registryResult\.data \|\| !stateResult\.data/);
});

test("open match projection returns only explicitly selected public fields", () => {
  assert.match(source, /select\("id,date,time,court,level,club,organization_name,player_count,spots,status,duration"\)/);
  assert.match(source, /\.limit\(100\)/);
});
