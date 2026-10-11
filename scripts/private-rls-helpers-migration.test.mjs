import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261011090000_move_rls_helpers_to_private_schema.sql",
);
const migration = fs.readFileSync(migrationPath, "utf8");

test("mueve todos los helpers RLS fuera del esquema público", () => {
  for (const name of [
    "can_manage_org",
    "can_moderate_org",
    "has_org_role",
    "is_org_member",
    "is_superadmin",
    "match_org_id",
    "tournament_category_org_id",
  ]) {
    assert.match(migration, new RegExp(`ALTER FUNCTION public\\.${name}\\([^;]+SET SCHEMA private`, "i"));
  }
});

test("preserva la evaluación RLS y fija el search_path de los helpers privados", () => {
  assert.match(migration, /GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION private\.match_org_id\(uuid\) TO anon, authenticated, service_role/i);
  assert.match(migration, /SET search_path = public, pg_temp/i);
  assert.match(migration, /private\.is_superadmin\(\)/i);
  assert.match(migration, /private\.has_org_role\(/i);
  assert.match(migration, /do not add this schema to Supabase PostgREST exposed schemas/i);
});

test("elimina EXECUTE implícito de PUBLIC para todos los helpers", () => {
  const revokeStatements = migration.match(/REVOKE ALL ON FUNCTION private\.[^;]+ FROM PUBLIC;/gi) || [];
  assert.equal(revokeStatements.length, 7);
});

test("actualiza las RPCs dependientes para llamar a helpers privados", () => {
  for (const signature of [
    "private.can_manage_org(",
    "private.match_org_id(",
    "private.can_moderate_org(",
  ]) {
    assert.ok(migration.includes(signature), `Falta la referencia esperada: ${signature}`);
  }
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.generate_tournament_sessions/i);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.lock_match_score/i);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.record_match_point/i);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.undo_last_match_point/i);
});
