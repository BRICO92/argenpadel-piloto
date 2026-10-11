import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261011070000_revoke_unused_tournament_org_id_rpc.sql",
);
const migration = fs.readFileSync(migrationPath, "utf8");

test("revoca ejecución pública de la RPC sin referencias internas", () => {
  assert.match(
    migration,
    /REVOKE\s+EXECUTE\s+ON\s+FUNCTION\s+public\.tournament_org_id\(uuid\)\s+FROM\s+PUBLIC\s*,\s*anon\s*,\s*authenticated/i,
  );
});

test("conserva ejecución para service_role", () => {
  assert.match(
    migration,
    /GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.tournament_org_id\(uuid\)\s+TO\s+service_role/i,
  );
});
