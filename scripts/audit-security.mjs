import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const IGNORED_DIRS = new Set([".git", ".next", "node_modules", "coverage", "playwright-report", "test-results"]);
const SOURCE_EXTENSIONS = new Set([".sql", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", ".yml", ".yaml"]);

function hasExplicitRevokeForPublicOrAnon(functionName, sql) {
  const revokes = sql.matchAll(/\brevoke\s+(?:all(?:\s+privileges)?|execute)\s+on\s+function\s+public\.(\"?[a-z_][\w$]*\"?)\s*\([^;]*?\)\s+from\s+([^;]+)(?:;|$)/gi);
  for (const match of revokes) {
    const revokedName = match[1].replaceAll('"', "").toLowerCase();
    if (revokedName !== functionName.toLowerCase()) continue;
    const roles = match[2]
      .split(",")
      .map((role) => role.trim().replace(/^"(.*)"$/, "$1").toLowerCase());
    if (roles.includes("public") || roles.includes("anon")) return true;
  }
  return false;
}

export function auditSecurityFiles(files) {");
  const pattern = new RegExp(
    "\\\\brevoke\\\\s+(?:all(?:\\\\s+privileges)?|execute)\\\\s+on\\\\s+function\\\\s+public\\\\.(?:\\\"" + escapedName + "\\\"|" + escapedName + ")\\\\s*\\\\([^;]*?\\\\)\\\\s+from\\\\s+([^;]+)(?:;|$)",
    "gi",
  );
  for (const match of sql.matchAll(pattern)) {
    const roles = match[1]
      .split(",")
      .map((role) => role.trim().replace(/^\"(.*)\"$/, "$1").toLowerCase());
    if (roles.includes("public") || roles.includes("anon")) return true;
  }
  return false;
}

export function auditSecurityFiles(files) {
  const findings = [];
  const add = (severity, code, file, message) => findings.push({ severity, code, file, message });
  const entries = Object.entries(files);
  const allSql = entries.filter(([file]) => file.endsWith(".sql")).map(([, content]) => content).join("\n");

  for (const [file, content] of entries) {
    if (!SOURCE_EXTENSIONS.has(path.extname(file))) continue;
    if (!file.endsWith(".test.mjs") && (/NEXT_PUBLIC_[A-Z0-9_]*(?:SERVICE_ROLE|SECRET_KEY|SB_SECRET)/i.test(content) ||
        /NEXT_PUBLIC_[A-Z0-9_]*(?:SUPABASE_)?SERVICE_ROLE_KEY/i.test(content))) {
      add("error", "PUBLIC_SECRET_ENV", file, "Una variable secreta parece expuesta con prefijo NEXT_PUBLIC_.");
    }
    if (!file.endsWith(".sql")) continue;

    const starts = [...content.matchAll(/\bcreate\s+(?:or\s+replace\s+)?function\s+(public\.)?("?[a-z_][\w$]*"?)\s*\(/gi)];
    for (let index = 0; index < starts.length; index++) {
      const match = starts[index];
      if (!match[1]) continue;
      const chunk = content.slice(match.index, starts[index + 1]?.index ?? content.length);
      const delimiterMatch = /\bas\s+(\$[a-z_0-9]*\$)/i.exec(chunk);
      if (!delimiterMatch) continue;
      const delimiter = delimiterMatch[1];
      const bodyStart = delimiterMatch.index + delimiterMatch[0].length;
      const bodyEnd = chunk.indexOf(delimiter, bodyStart);
      if (bodyEnd < 0) continue;
      const header = chunk.slice(0, delimiterMatch.index);
      const body = chunk.slice(bodyStart, bodyEnd);
      if (!/\bsecurity\s+definer\b/i.test(header)) continue;

      const functionName = match[2].replaceAll('"', "").toLowerCase();
      const location = `${file} (public.${functionName})`;
      if (!/\bset\s+search_path\s*=/i.test(header)) {
        add("warning", "DEFINER_WITHOUT_SEARCH_PATH", location, "La función SECURITY DEFINER no fija search_path.");
      }
      if (!/\bauth\.uid\s*\(\s*\)/i.test(body)) {
        add("warning", "DEFINER_WITHOUT_AUTH_UID", location, "La función SECURITY DEFINER no referencia auth.uid(); verificar autorización dentro de la función.");
      }
      if (!hasExplicitRevokeForPublicOrAnon(functionName, allSql)) {
        add("warning", "DEFINER_EXECUTE_NOT_REVOKED", location, "No se encontró una revocación explícita de ejecución para PUBLIC/anon en las migraciones del repositorio.");
      }
    }
  }

  const errors = findings.filter((finding) => finding.severity === "error").length;
  const warnings = findings.filter((finding) => finding.severity === "warning").length;
  return { ok: errors === 0, scannedFiles: entries.length, errors, warnings, findings };
}

async function collectFiles(root, relative = "") {
  const files = {};
  const directory = path.join(root, relative);
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") return files;
    throw error;
  }
  for (const entry of entries) {
    const child = path.join(relative, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) Object.assign(files, await collectFiles(root, child));
    } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      files[child.split(path.sep).join("/")] = await fs.readFile(path.join(root, child), "utf8");
    }
  }
  return files;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const report = auditSecurityFiles(await collectFiles(process.cwd()));
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } catch (error) {
    console.error("No se pudo completar la auditoría de seguridad:", error instanceof Error ? error.message : error);
    process.exitCode = 2;
  }
}
