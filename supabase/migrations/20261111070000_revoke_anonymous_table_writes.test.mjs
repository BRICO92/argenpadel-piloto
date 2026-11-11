import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261111070000_revoke_anonymous_table_writes.sql", import.meta.url),
  "utf8",
);

test("anonymous table write grants are revoked across public tables and views", () => {
  assert.match(sql, /DO \$migration\$[\s\S]*relkind IN \('r', 'p', 'v'\)/i);
  assert.match(sql, /REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE[\s\S]*FROM anon/i);
});

test("only the two intentional public banner analytics endpoints retain anonymous INSERT", () => {
  assert.match(sql, /GRANT INSERT ON TABLE public\.banner_clicks, public\.banner_impressions TO anon/i);
  assert.doesNotMatch(sql, /GRANT (?:ALL|INSERT, UPDATE|UPDATE|DELETE)[\s\S]*TO anon/i);
});

test("future tables do not inherit anonymous write privileges", () => {
  assert.match(sql, /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public[\s\S]*REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon/i);
});
