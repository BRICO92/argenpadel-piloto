import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261011030000_harden_definer_rpc_exposure.sql",
);
const migration = fs.readFileSync(migrationPath, "utf8");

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
    assert.match(
      migration,
      new RegExp("ALTER\\s+FUNCTION\\s+public\\." + name + "\\s*\\([\\s\\S]*?\\)\\s+SET\\s+search_path\\s*=\\s*public\\s*,\\s*pg_temp", "i"),
      name + " must explicitly put pg_temp last in search_path",
    );
  }
});

test("revokes unauthenticated execution of the tournament-session mutation RPC", () => {
  assert.match(
    migration,
    /REVOKE\\s+EXECUTE\\s+ON\\s+FUNCTION\\s+public\\.generate_tournament_sessions\\s*\\([\\s\\S]*?\\)\\s+FROM\\s+PUBLIC\\s*,\\s*anon/i,
  );
  assert.match(
    migration,
    /GRANT\\s+EXECUTE\\s+ON\\s+FUNCTION\\s+public\\.generate_tournament_sessions\\s*\\([\\s\\S]*?\\)\\s+TO\\s+authenticated\\s*,\\s*service_role/i,
  );
});
