import test from "node:test";
import assert from "node:assert/strict";
import { auditSecurityFiles } from "./audit-security.mjs";

test("acepta una función SECURITY DEFINER con search_path, auth.uid y revocación explícita", () => {
  const report = auditSecurityFiles({
    "supabase/migrations/001.sql": `
      create or replace function public.safe_action()
      returns void language plpgsql security definer
      set search_path = public, pg_temp
      as $function$ begin
        if auth.uid() is null then raise exception 'Authentication required'; end if;
      end; $function$;
      revoke execute on function public.safe_action() from public, anon;
      grant execute on function public.safe_action() to authenticated;
    `
  });
  assert.equal(report.ok, true);
  assert.equal(report.errors, 0);
  assert.equal(report.warnings, 0);
});

test("advierte cuando una función SECURITY DEFINER no fija search_path", () => {
  const report = auditSecurityFiles({
    "supabase/migrations/002.sql": `
      create or replace function public.unsafe_action()
      returns void language plpgsql security definer
      as $function$ begin perform auth.uid(); end; $function$;
    `
  });
  assert.equal(report.ok, true);
  assert.ok(report.findings.some((finding) => finding.code === "DEFINER_WITHOUT_SEARCH_PATH" && finding.severity === "warning"));
});

test("advierte cuando una función privilegiada no valida identidad o conserva ejecución pública", () => {
  const report = auditSecurityFiles({
    "supabase/migrations/003.sql": `
      create or replace function public.weak_action()
      returns void language plpgsql security definer
      set search_path = public, pg_temp
      as $function$ begin perform 1; end; $function$;
    `
  });
  assert.equal(report.ok, true);
  assert.ok(report.findings.some((finding) => finding.code === "DEFINER_WITHOUT_AUTH_UID"));
  assert.ok(report.findings.some((finding) => finding.code === "DEFINER_EXECUTE_NOT_REVOKED"));
});

test("detecta variables de secretos expuestas con prefijo NEXT_PUBLIC_", () => {
  // Divide el identificador para evitar que el propio auditor confunda el fixture con código expuesto.
  const exposedName = ["NEXT", "PUBLIC", "SUPABASE", "SERVICE", "ROLE", "KEY"].join("_");
  const report = auditSecurityFiles({
    "lib/config.ts": `const key = process.env.${exposedName};`
  });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((finding) => finding.code === "PUBLIC_SECRET_ENV"));
});

test("reconoce REVOKE ALL PRIVILEGES sobre una función SECURITY DEFINER", () => {
  const report = auditSecurityFiles({
    "supabase/migrations/004.sql": [
      "create or replace function public.safe_action()",
      "returns void language plpgsql security definer",
      "set search_path = public, pg_temp",
      "as $function$ begin perform auth.uid(); end; $function$;",
      "revoke all privileges on function public.safe_action() from PUBLIC;"
    ].join("\n")
  });
  assert.equal(report.ok, true);
  assert.equal(report.warnings, 0);
});

test("no confunde un rol que contiene la palabra public con el rol PUBLIC", () => {
  const report = auditSecurityFiles({
    "supabase/migrations/005.sql": [
      "create or replace function public.weak_action()",
      "returns void language plpgsql security definer",
      "set search_path = public, pg_temp",
      "as $function$ begin perform auth.uid(); end; $function$;",
      "revoke execute on function public.weak_action() from some_public_role;"
    ].join("\n")
  });
  assert.ok(report.findings.some((finding) =>
    finding.code === "DEFINER_EXECUTE_NOT_REVOKED" && finding.severity === "warning"
  ));
});
