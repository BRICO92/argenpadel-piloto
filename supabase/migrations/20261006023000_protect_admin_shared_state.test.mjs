import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const migration = fs.readFileSync(
  path.join(here, "20261006023000_protect_admin_shared_state.sql"),
  "utf8",
);

test("admin shared state protects operational writes from anon", () => {
  assert.match(migration, /state_key not in \('court_slots', 'recurring_bookings'\)/);
  assert.match(migration, /app_shared_state_admin_insert[\s\S]*to authenticated[\s\S]*state_key in \('court_slots', 'recurring_bookings'\)/);
  assert.match(migration, /app_shared_state_admin_update[\s\S]*to authenticated[\s\S]*state_key in \('court_slots', 'recurring_bookings'\)/);
  assert.doesNotMatch(
    migration,
    /create policy app_shared_state_insert[\s\S]*to anon[\s\S]*with check \(true\)/,
  );
  assert.doesNotMatch(
    migration,
    /create policy app_shared_state_update[\s\S]*to anon[\s\S]*using \(true\)/,
  );
});
