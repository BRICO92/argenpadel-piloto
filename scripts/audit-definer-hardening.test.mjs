import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261011030000_harden_definer_rpc_exposure.sql",
);
const migration = fs.readFileSync(migrationPath, "utf8");
const statements = migration
  .replace(/^--.*$/gm, "")
  .split(";")
  .map((statement) => statement.trim())
  .filter(Boolean);

const hardenedFunctions = [
  "can_manage_org",
  "can_moderate_org",
  "generate_tournament_sessions",
  "has_org_role",
  "is_org_member",
  "is_superadmin",
  "match_org_id",
  "tournament_category_org_id",
  "tournament_org_id",
];

test("pins the search_path for every SECURITY DEFINER helper found in the live audit", () => {
  for (const name of hardenedFunctions) {
    const statement = statements.find((item) =>
      item.toLowerCase().startsWith("alter function public." + name + "(")
    );
    assert.ok(statement, name + " must have an ALTER FUNCTION statement");
    assert.ok(statement.includes("SET search_path = public, pg_temp"), name + " must pin search_path");
  }
});

test("revokes unauthenticated execution of the tournament-session mutation RPC", () => {
  const revoke = statements.find((item) =>
    item.toLowerCase().startsWith("revoke execute on function public.generate_tournament_sessions(")
      );
  const grant = statements.find((item) =>
    item.toLowerCase().startsWith("grant execute on function public.generate_tournament_sessions(")
  );
  assert.ok(revoke && revoke.includes("FROM PUBLIC, anon"));
  assert.ok(grant && grant.includes("TO authenticated, service_role"));
});
