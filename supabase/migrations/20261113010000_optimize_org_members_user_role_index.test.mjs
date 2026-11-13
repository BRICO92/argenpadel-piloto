import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261113010000_optimize_org_members_user_role_index.sql", import.meta.url),
  "utf8",
);
const normalized = sql.replace(/\s+/g, " ").trim().toLowerCase();

test("organization membership index matches the superadmin RLS lookup", () => {
  assert.match(normalized, /create index if not exists organization_members_user_role_idx on public\.organization_members \(user_id, role\)/);
  assert.match(normalized, /private\.is_superadmin/);
});

test("replacement preserves the user_id foreign-key leading prefix", () => {
  assert.match(normalized, /\(user_id, role\)/);
  assert.match(normalized, /drop index if exists public\.idx_org_members_user/);
});

test("index replacement is atomic and does not alter policies or data", () => {
  assert.match(normalized, /^--[\s\S]*begin;[\s\S]*commit;$/);
  assert.doesNotMatch(normalized, /\b(alter table|drop policy|create policy|truncate|delete from|update public\.)\b/);
});
