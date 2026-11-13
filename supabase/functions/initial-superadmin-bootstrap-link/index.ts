import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const BOOTSTRAP_EMAIL = "briancoceresf@gmail.com";
const ALLOWED_ORIGINS = new Set([
  "https://argenpadel-piloto.vercel.app",
  "https://argenpadel-piloto-git-fix-stage7-org-93f2bf-briancoceresf-8009.vercel.app",
]);

function isAllowedOrigin(origin: string): boolean {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === "https:"
      && url.origin === origin
      && /^argenpadel-piloto-[a-z0-9]+-briancoceresf-8009\.vercel\.app$/.test(url.hostname);
  } catch {
    return false;
  }
}
function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-bootstrap-token",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Origin": origin,
    "Vary": "Origin",
  };
}

function response(body: Record<string, unknown>, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

function safeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

Deno.serve(async (req: Request) => {
  const requestOrigin = req.headers.get("Origin") || "";
  if (!isAllowedOrigin(requestOrigin)) {
    return new Response(JSON.stringify({ error: "Origen no autorizado." }), {
      status: 403,
      headers: { "Content-Type": "application/json", "Vary": "Origin" },
    });
  }
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(requestOrigin) });
  if (req.method !== "POST") return response({ error: "Método no permitido." }, 405, requestOrigin);

  const expectedToken = Deno.env.get("INITIAL_SUPERADMIN_SETUP_TOKEN") || "";
  const suppliedToken = req.headers.get("x-bootstrap-token") || "";
  if (expectedToken.length < 32 || !safeEqual(suppliedToken, expectedToken)) {
    return response({ error: "Código de activación inicial incorrecto." }, 401, requestOrigin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return response({ error: "La función no está configurada completamente." }, 500, requestOrigin);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [{ data: usersPage, error: usersError }, { count: organizationsCount, error: organizationsError }, { count: membersCount, error: membersError }] = await Promise.all([
    adminClient.auth.admin.listUsers({ page: 1, perPage: 2 }),
    adminClient.from("organizations").select("id", { count: "exact", head: true }),
    adminClient.from("organization_members").select("id", { count: "exact", head: true }),
  ]);

  if (usersError || organizationsError || membersError) {
    return response({ error: "No se pudo verificar el estado inicial de la plataforma." }, 500, requestOrigin);
  }
  if ((organizationsCount || 0) > 0 || (membersCount || 0) > 0 || (usersPage.users.length > 1)) {
    return response({ error: "El alta inicial ya no está disponible porque la plataforma dejó de estar vacía." }, 409, requestOrigin);
  }

  const existingUser = usersPage.users[0];
  if (existingUser && existingUser.email?.toLowerCase() !== BOOTSTRAP_EMAIL) {
    return response({ error: "La única cuenta existente no coincide con el correo autorizado para el bootstrap." }, 409, requestOrigin);
  }

  const activationType: "invite" | "magiclink" = existingUser ? "magiclink" : "invite";
  const { data, error } = await adminClient.auth.admin.generateLink({
    type: activationType,
    email: BOOTSTRAP_EMAIL,
  });
  if (error || !data?.properties?.hashed_token) {
    return response({ error: "No se pudo generar el enlace de activación inicial. Intentá nuevamente." }, 409, requestOrigin);
  }

  const siteUrl = requestOrigin;
  const activationUrl = new URL("/auth/activate", siteUrl);
  activationUrl.searchParams.set("token_hash", data.properties.hashed_token);
  activationUrl.searchParams.set("type", activationType);

  return response({
    email: BOOTSTRAP_EMAIL,
    activationUrl: activationUrl.toString(),
    activationType,
    delivery: "manual_link",
  }, 200, requestOrigin);
});
