export function assertSupabaseProjectTarget(connectionString, expectedProjectRef) {
  if (typeof connectionString !== "string" || !connectionString.trim()) {
    throw new Error("Falta la URL de conexión Supabase.");
  }
  if (!/^[a-z0-9]{20}$/.test(String(expectedProjectRef || ""))) {
    throw new Error("El project ref esperado no es válido.");
  }

  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("La URL de conexión Supabase no es válida.");
  }

  if (!["postgres:", "postgresql:"].includes(url.protocol)) {
    throw new Error("La conexión configurada no es PostgreSQL.");
  }

  const host = url.hostname.toLowerCase();
  const username = decodeURIComponent(url.username);
  const directHost = host === "db." + expectedProjectRef + ".supabase.co";
  const poolerHost =
    host.endsWith(".pooler.supabase.com") &&
    username.endsWith("." + expectedProjectRef);

  if (!directHost && !poolerHost) {
    throw new Error(
      "La conexión Supabase no apunta al proyecto esperado " +
        expectedProjectRef +
        " (host detectado: " +
        host +
        ").",
    );
  }

  return { host, projectRef: expectedProjectRef };
}

function main() {
  const expected = process.env.SUPABASE_EXPECTED_PROJECT_REF;
  const variables = ["SUPABASE_DB_URL", "SUPABASE_MIGRATION_DB_URL"].filter(
    (name) => Boolean(process.env[name]),
  );

  if (!expected || variables.length === 0) {
    throw new Error("Falta SUPABASE_EXPECTED_PROJECT_REF o una URL Supabase.");
  }

  for (const name of variables) {
    const result = assertSupabaseProjectTarget(process.env[name], expected);
    console.log(name + ": destino verificado (" + result.projectRef + ", " + result.host + ").");
  }
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "No se pudo verificar el destino Supabase.");
    process.exitCode = 1;
  }
}
