import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261011060000_lock_down_category_reference_tables.sql",
);
const migration = fs.readFileSync(migrationPath, "utf8");

test("retira todos los privilegios SQL directos de tablas sin políticas RLS", () => {
  assert.match(
    migration,
    /REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+TABLE\s+public\.category_promotions\s*,\s*public\.category_thresholds\s+FROM\s+anon\s*,\s*authenticated/is,
  );
});

test("documenta que las tablas no tienen políticas y conserva service_role", () => {
  assert.match(migration, /RLS enabled but intentionally have no policies/i);
  assert.match(migration, /service_role retains its existing privileges/i);
  assert.doesNotMatch(migration, /FROM\s+[^;]*service_role/i);
  assert.doesNotMatch(migration, /CREATE\s+POLICY|ALTER\s+TABLE[^;]*DISABLE\s+ROW\s+LEVEL\s+SECURITY/i);
});
