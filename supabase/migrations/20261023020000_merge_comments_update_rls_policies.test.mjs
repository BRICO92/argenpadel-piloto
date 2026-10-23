import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("./20261023020000_merge_comments_update_rls_policies.sql", import.meta.url),
  "utf8",
);
const sql = migration.replace(/--.*$/gm, "");

test("merges only the two overlapping comments UPDATE policies", () => {
  assert.match(sql, /DROP POLICY IF EXISTS comments_moderate ON public\.comments/i);
  assert.match(sql, /DROP POLICY IF EXISTS comments_update_self_pending ON public\.comments/i);
  assert.match(sql, /CREATE POLICY comments_update_author_or_moderator\s+ON public\.comments/i);
  assert.equal((sql.match(/DROP POLICY IF EXISTS/gi) ?? []).length, 2);
  assert.equal((sql.match(/CREATE POLICY/gi) ?? []).length, 1);
  assert.match(sql, /AS PERMISSIVE\s+FOR UPDATE\s+TO public/i);
});

test("preserves both authorization paths in USING and WITH CHECK", () => {
  const moderator = /private\.can_moderate_org\(organization_id\)/i;
  const authorPending = /author_id\s*=\s*\(SELECT auth\.uid\(\)\)\s+AND\s+moderation_status\s*=\s*'PENDING'::moderation_status/i;
  const using = /USING\s*\(([\s\S]*?)\)\s*WITH CHECK/i.exec(sql)?.[1] ?? "";
  const withCheck = /WITH CHECK\s*\(([\s\S]*?)\)\s*;\s*COMMIT/i.exec(sql)?.[1] ?? "";

  for (const [clause, expression] of [["USING", using], ["WITH CHECK", withCheck]]) {
    assert.match(expression, moderator, clause + " must retain moderator authorization");
    assert.match(expression, authorPending, clause + " must retain author-only pending authorization");
    assert.match(expression, /\bOR\b/i, clause + " must preserve the old permissive OR behavior");
  }
  assert.equal(using.replace(/\s+/g, " ").trim(), withCheck.replace(/\s+/g, " ").trim(),
    "row eligibility and new-row validation must enforce the same authorization paths");
});

test("uses statement-level auth.uid evaluation and does not broaden to other commands", () => {
  assert.match(sql, /\(SELECT auth\.uid\(\)\)/);
  assert.doesNotMatch(sql, /\bFOR\s+(ALL|SELECT|INSERT|DELETE)\b/i);
  assert.doesNotMatch(sql, /\b(GRANT|REVOKE|ALTER\s+TABLE|TRUNCATE|DELETE\s+FROM)\b/i);
});
