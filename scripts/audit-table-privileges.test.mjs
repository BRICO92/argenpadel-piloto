import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261011040000_revoke_excess_table_privileges.sql",
);
const migration = fs.readFileSync(migrationPath, "utf8");

test("revoca privilegios de tabla innecesarios a anon y authenticated", () => {
  assert.match(
    migration,
    /REVOKE\s+TRUNCATE\s*,\s*REFERENCES\s*,\s*TRIGGER\s+ON\s+ALL\s+TABLES\s+IN\s+SCHEMA\s+public\s+FROM\s+anon\s*,\s*authenticated/is,
  );
});

test("preserva privilegios CRUD y el control de acceso mediante RLS", () => {
  assert.match(migration, /RLS continues to govern SELECT\/INSERT\/UPDATE\/DELETE/i);
  assert.doesNotMatch(migration, /REVOKE\s+(?:ALL|SELECT|INSERT|UPDATE|DELETE)\b/i);
});

test("endurece ACL por defecto para futuras tablas creadas por el rol de migración", () => {
  assert.match(
    migration,
    /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public\s+REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated/i,
  );
  assert.doesNotMatch(migration, /ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin/i);
  assert.match(migration, /remain a separately tracked item requiring authorized access/i);
});
