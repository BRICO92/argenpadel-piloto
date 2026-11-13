import test from "node:test";
import assert from "node:assert/strict";
import { assertSupabaseProjectTarget } from "./assert-supabase-target.mjs";

const ref = "wtxhxgzbbsnofnieivsy";

test("accepts a direct Supabase database host for the expected project", () => {
  const result = assertSupabaseProjectTarget(
    "postgresql://postgres:secret@db." + ref + ".supabase.co:5432/postgres",
    ref,
  );
  assert.equal(result.projectRef, ref);
  assert.equal(result.host, "db." + ref + ".supabase.co");
});

test("accepts the Supabase pooler when the username contains the project ref", () => {
  const result = assertSupabaseProjectTarget(
    "postgresql://postgres." + ref + ":secret@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
    ref,
  );
  assert.equal(result.projectRef, ref);
  assert.equal(result.host, "aws-0-us-east-1.pooler.supabase.com");
});

test("rejects a connection to another Supabase project", () => {
  assert.throws(
    () =>
      assertSupabaseProjectTarget(
        "postgresql://postgres:secret@db.abcdefghijklmnopqrst.supabase.co:5432/postgres",
        ref,
      ),
    /no apunta al proyecto esperado/,
  );
});

test("rejects malformed refs and non-PostgreSQL URLs", () => {
  assert.throws(
    () => assertSupabaseProjectTarget("postgresql://postgres:secret@db." + ref + ".supabase.co/postgres", "wrong"),
    /project ref esperado/,
  );
  assert.throws(
    () => assertSupabaseProjectTarget("https://example.com", ref),
    /no es PostgreSQL/,
  );
});
