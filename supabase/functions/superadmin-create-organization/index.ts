import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function response(body: Record<string, unknown>, status: number, origin: string | null, allowedOrigins: string[]) {
  const responseOrigin = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Access-Control-Allow-Origin": responseOrigin,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req: Request) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const siteUrl = Deno.env.get("SITE_URL");

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !siteUrl) {
    return new Response(JSON.stringify({ error: "La función no está configurada completamente." }), { status: 500 });
  }

  const origin = req.headers.get("Origin");
  const allowedOrigins = [
    new URL(siteUrl).origin,
    ...(Deno.env.get("ALLOWED_ORIGINS") || "").split(",").map(value => value.trim()).filter(Boolean),
  ];
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.includes(origin)) return new Response("forbidden", { status: 403 });
    return new Response("ok", { headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin || allowedOrigins[0] } });
  }
  if (req.method !== "POST") {
    return response({ error: "Método no permitido." }, 405, origin, allowedOriginss);
  }
  if (origin && !allowedOrigins.includes(origin)) {
    return response({ error: "Origen no autorizado." }, 403, origin, allowedOriginss);
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return response({ error: "Se requiere una sesión autenticada." }, 401, origin, allowedOrigins);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: callerData, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerData.user || !callerData.user.email_confirmed_at) {
    return response({ error: "La sesión debe pertenecer a una cuenta con correo verificado." }, 401, origin, allowedOrigins);
  }

  const { data: superadminMembership, error: membershipError } = await adminClient
    .from("organization_members")
    .select("id")
    .eq("user_id", callerData.user.id)
    .eq("role", "superadmin")
    .limit(1)
    .maybeSingle();

  if (membershipError || !superadminMembership) {
    return response({ error: "Sólo el superadministrador de la plataforma puede crear organizaciones." }, 403, origin, allowedOrigins);
  }

  let input: { organizationName?: unknown; organizationSlug?: unknown; adminEmail?: unknown };
  try {
    input = await req.json();
  } catch {
    return response({ error: "El cuerpo de la solicitud no es válido." }, 400, origin, allowedOrigins);
  }

  const organizationName = typeof input.organizationName === "string" ? input.organizationName.trim() : "";
  const organizationSlug = typeof input.organizationSlug === "string" ? input.organizationSlug.trim().toLowerCase() : "";
  const adminEmail = typeof input.adminEmail === "string" ? input.adminEmail.trim().toLowerCase() : "";

  if (organizationName.length < 2 || organizationName.length > 100) {
    return response({ error: "El nombre del club debe tener entre 2 y 100 caracteres." }, 400, origin, allowedOrigins);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(organizationSlug) || organizationSlug.length > 80) {
    return response({ error: "El identificador debe usar letras minúsculas, números y guiones." }, 400, origin, allowedOrigins);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail) || adminEmail.length > 254) {
    return response({ error: "Ingresá un correo electrónico válido para el administrador del club." }, 400, origin, allowedOrigins);
  }

  const { data: existingOrg } = await adminClient
    .from("organizations")
    .select("id")
    .eq("slug", organizationSlug)
    .maybeSingle();
  if (existingOrg) {
    return response({ error: "Ya existe un club con ese identificador." }, 409, origin, allowedOrigins);
  }

  // Generate a one-time invite token without using the default email link.
  // The returned URL lands on a page that waits for a human click before
  // verifyOtp, so mail security scanners cannot consume the token on preview.
  const { data: inviteData, error: inviteError } = await adminClient.auth.admin.generateLink({
    type: "invite",
    email: adminEmail,
    options: { redirectTo: new URL("/auth/activate", siteUrl).toString() },
  });

  if (inviteError || !inviteData?.user?.id || !inviteData.properties?.hashed_token) {
    return response({
      error: inviteError?.message?.includes("already")
        ? "Ese correo ya tiene una cuenta. La persona debe ingresar con su cuenta existente; no se creó otro usuario."
        : "No se pudo generar la invitación. Verificá si el correo ya está registrado e intentá nuevamente.",
    }, 409, origin, allowedOrigins);
  }

  const userId = inviteData.user.id;
  const { data: organization, error: organizationError } = await adminClient
    .from("organizations")
    .insert({ name: organizationName, slug: organizationSlug, email: adminEmail })
    .select("id,name,slug")
    .single();

  if (organizationError || !organization) {
    await adminClient.auth.admin.deleteUser(userId);
    return response({ error: "No se pudo crear el club. No quedó activa la invitación." }, 500, origin, allowedOrigins);
  }

  const { error: memberError } = await adminClient
    .from("organization_members")
    .insert({ organization_id: organization.id, user_id: userId, role: "club_admin" });

  if (memberError) {
    await adminClient.from("organizations").delete().eq("id", organization.id);
    await adminClient.auth.admin.deleteUser(userId);
    return response({ error: "No se pudo asignar el administrador. Se revirtió el alta del club." }, 500, origin, allowedOrigins);
  }

  const activationUrl = new URL("/auth/activate", siteUrl);
  activationUrl.searchParams.set("token_hash", inviteData.properties.hashed_token);
  activationUrl.searchParams.set("type", "invite");

  return response({
    organization: { id: organization.id, name: organization.name, slug: organization.slug },
    invitedEmail: adminEmail,
    activationUrl: activationUrl.toString(),
    delivery: "manual_link",
  }, 201, origin, allowedOrigins);
});
