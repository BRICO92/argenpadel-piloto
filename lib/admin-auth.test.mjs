import test from "node:test";
import assert from "node:assert/strict";
import { hasAdminRole } from "./admin-auth.mjs";

test("admin role requires explicit app_metadata role", () => {
  assert.equal(hasAdminRole({ app_metadata: { role: "admin" } }), true);
  assert.equal(hasAdminRole({ app_metadata: { role: "authenticated" } }), false);
  assert.equal(hasAdminRole({ user_metadata: { role: "admin" } }), false);
  assert.equal(hasAdminRole({ app_metadata: {} }), false);
  assert.equal(hasAdminRole(null), false);
  assert.equal(hasAdminRole(undefined), false);
  assert.equal(hasAdminRole({ app_metadata: null }), false);
});
