import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("./20261111070000_restrict_anonymous_table_access.sql", import.meta.url),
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

test("anonymous sequence access is limited to USAGE on the two analytics sequences", () => {
  assert.match(sql, /REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon/i);
  assert.match(sql, /GRANT USAGE ON SEQUENCE[\s\S]*public\.banner_clicks_id_seq[\s\S]*public\.banner_impressions_id_seq[\s\S]*TO anon/i);
  assert.match(sql, /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public[\s\S]*REVOKE ALL ON SEQUENCES FROM PUBLIC, anon/i);
});

test("revokes MAINTAIN and private-table SELECT from anon without removing analytics INSERT", () => {
  assert.match(sql, /REVOKE MAINTAIN ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon/i);
  assert.match(sql, /REVOKE SELECT ON TABLE[\s\S]*public\.audit_logs[\s\S]*public\.banner_clicks[\s\S]*public\.invoices[\s\S]*FROM anon/i);
  assert.match(sql, /GRANT INSERT ON TABLE public\.banner_clicks, public\.banner_impressions TO anon/i);
  assert.match(sql, /REVOKE MAINTAIN ON TABLES FROM PUBLIC, anon/i);
});

test("revokes default EXECUTE on future public functions from PUBLIC and anon", () => {
  assert.match(sql, /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public[\\s\\S]*REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon/i);
});
