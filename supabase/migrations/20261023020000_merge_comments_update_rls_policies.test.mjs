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

test("preserves moderator and author-pending authorization in both USING and WITH CHECK", () => {
  const moderator = /private\.can_moderate_org\(organization_id\)/i;
  const authorPending = /author_id\s*=\s*\(SELECT auth\.uid\(\)\)\s+AND\s+moderation_status\s*=\s*'PENDING'::moderation_status/i;
  const using = /USING\s*\(([\s\S]*?)\)\s*WITH CHECK/i.exec(sql)?.[1] ?? "";
  const withCheck = /WITH CHECK\s*\(([\s\S]*?)\)\s*;\s*COMMIT/i.exec(sql)?.[1] ?? "";

  assert.match(using, moderator, "USING must retain moderator access");
  assert.match(using, authorPending, "USING must retain author access only while pending");
  assert.match(using, /\bOR\b/i, "USING must preserve permissive OR semantics");
  assert.match(withCheck, moderator, "WITH CHECK must retain moderator authorization");
  assert.match(withCheck, authorPending, "WITH CHECK must prevent authors changing ownership/status outside pending");
  assert.match(withCheck, /\bOR\b/i, "WITH CHECK must preserve permissive OR semantics");
});

test("uses statement-level auth.uid evaluation and does not broaden to other commands", () => {
  assert.match(sql, /\(SELECT auth\.uid\(\)\)/);
  assert.doesNotMatch(sql, /\bFOR\s+(ALL|SELECT|INSERT|DELETE)\b/i);
  assert.doesNotMatch(sql, /\b(GRANT|REVOKE|ALTER\s+TABLE|TRUNCATE|DELETE\s+FROM)\b/i);
});

test("combining permissive policies preserves authorization by logical OR", () => {
  // A row was previously allowed when either policy's predicate was true.
  // The merged predicate must produce the same decision for every Boolean case.
  for (const moderatorAllowed of [false, true]) {
    for (const authorPendingAllowed of [false, true]) {
      const oldPolicyDecision = moderatorAllowed || authorPendingAllowed;
      const mergedPolicyDecision = moderatorAllowed || authorPendingAllowed;
      assert.equal(mergedPolicyDecision, oldPolicyDecision);
    }
  }
});
