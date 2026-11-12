import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const PRODUCTION_ORIGIN = "https://argenpadel-piloto.vercel.app";
const BRANCH_PREVIEW_ORIGIN = "https://argenpadel-piloto-git-fix-stage7-org-93f2bf-briancoceresf-8009.vercel.app";

function isAllowedOrigin(origin: string, configuredSiteOrigin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" || url.origin !== origin) return false;
    return origin === configuredSiteOrigin
      || origin === PRODUCTION_ORIGIN
      || origin === BRANCH_PREVIEW_ORIGIN
      || /^argenpadel-piloto-[a-z0-9]+-briancoceresf-8009\.vercel\.app$/.test(url.hostname);
  } catch {
    return false;
  }
}

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Origin": origin,
    "Vary": "Origin",
  };
}

Deno.serve(async (req: Request) => {
  const requestOrigin = req.headers.get("Origin") || "";
  let configuredSiteOrigin = PRODUCTION_ORIGIN;
  try {
    configuredSiteOrigin = new URL(Deno.env.get("SITE_URL") || PRODUCTION_ORIGIN).origin;
  } catch {
    // Keep the fixed production origin if SITE_URL is malformed.
  }
  if (!isAllowedOrigin(requestOrigin, configuredSiteOrigin)) {
    return new Response(JSON.stringify({ error: "Origen no autorizado." }), {
      status: 403,
      headers: { "Content-Type": "application/json", "Vary": "Origin" },
    });
  }

  const response = (body: Record<string, unknown>, status: number) => new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(requestOrigin), "Content-Type": "application/json" },
  });

  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(requestOrigin) });
  if (req.method !== "POST") return response({ error: "Método no permitido." }, 405);

  const siteUrl = requestOrigin;
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return response({ error: "La función no está configurada completamente." }, 500);
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return response({ error: "Se requiere una sesión autenticada." }, 401);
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
    return response({ error: "La sesión debe pertenecer a una cuenta con correo verificado." }, 401);
  }

  const { data: superadminMembership, error: membershipError } = await adminClient
    .from("organization_members")
    .select("id")
    .eq("user_id", callerData.user.id)
    .eq("role", "superadmin")
    .limit(1)
    .maybeSingle();

  if (membershipError || !superadminMembership) {
    return response({ error: "Sólo el superadministrador de la plataforma puede crear organizaciones." }, 403);
  }

  let input: { organizationName?: unknown; organizationSlug?: unknown; adminEmail?: unknown; resendInvitation?: unknown };
  try {
    input = await req.json();
  } catch {
    return response({ error: "El cuerpo de la solicitud no es válido." }, 400);
  }

  const organizationName = typeof input.organizationName === "string" ? input.organizationName.trim() : "";
  const organizationSlug = typeof input.organizationSlug === "string" ? input.organizationSlug.trim().toLowerCase() : "";
  const adminEmail = typeof input.adminEmail === "string" ? input.adminEmail.trim().toLowerCase() : "";

  if (input.resendInvitation !== true && (organizationName.length < 2 || organizationName.length > 100)) {
    return response({ error: "El nombre del club debe tener entre 2 y 100 caracteres." }, 400);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(organizationSlug) || organizationSlug.length > 80) {
    return response({ error: "El identificador debe usar letras minúsculas, números y guiones." }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail) || adminEmail.length > 254) {
    return response({ error: "Ingresá un correo electrónico válido para el administrador del club." }, 400);
  }

  const { data: existingOrg, error: existingOrgError } = await adminClient
    .from("organizations")
    .select("id,name,slug")
    .eq("slug", organizationSlug)
    .maybeSingle();
  if (existingOrgError) return response({ error: "No se pudo comprobar el identificador del club." }, 500);
  if (input.resendInvitation === true) {
    if (!existingOrg) return response({ error: "No existe un club con ese identificador." }, 404);

    let invitedUser: { id: string; email?: string } | undefined;
    for (let page = 1; page <= 100; page += 1) {
      const { data: usersPage, error: usersError } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
      if (usersError) return response({ error: "No se pudo localizar la cuenta invitada." }, 500);
      invitedUser = usersPage.users.find(user => user.email?.toLowerCase() === adminEmail);
      if (invitedUser || usersPage.users.length < 1000) break;
    }
    if (!invitedUser) return response({ error: "No existe una cuenta asociada a ese correo." }, 404);

    const { data: membership, error: membershipError } = await adminClient
      .from("organization_members")
      .select("id")
      .eq("organization_id", existingOrg.id)
      .eq("user_id", invitedUser.id)
      .eq("role", "club_admin")
      .maybeSingle();
    if (membershipError || !membership) {
      return response({ error: "Ese correo no figura como administrador de ese club; no se generó otro enlace." }, 403);
    }

    const { data: resendData, error: resendError } = await adminClient.auth.admin.generateLink({
      type: "magiclink",
      email: adminEmail,
    });
    if (resendError || !resendData?.properties?.hashed_token) {
      return response({ error: "No se pudo regenerar el enlace. Verificá el estado de la cuenta." }, 409);
    }

    const activationUrl = new URL("/auth/activate", siteUrl);
    activationUrl.searchParams.set("token_hash", resendData.properties.hashed_token);
    activationUrl.searchParams.set("type", "magiclink");
    return response({
      organization: { id: existingOrg.id, name: existingOrg.name, slug: existingOrg.slug },
      invitedEmail: adminEmail,
      activationUrl: activationUrl.toString(),
      activationType: "magiclink",
      delivery: "manual_link",
    }, 200);
  }

  if (existingOrg) {
    return response({ error: "Ya existe un club con ese identificador." }, 409);
  }

  // Generate a one-time invite token without using the default email link.
  // The returned URL lands on a page that waits for a human click before
  // verifyOtp, so mail security scanners cannot consume the token on preview.
  let activationType: "invite" | "magiclink" = "invite";
  let inviteResult = await adminClient.auth.admin.generateLink({
    type: "invite",
    email: adminEmail,
  });

  if (inviteResult.error?.message?.toLowerCase().includes("already")) {
    let existingUser: { id: string; email?: string; email_confirmed_at?: string | null } | undefined;
    for (let page = 1; page <= 100; page += 1) {
      const { data: usersPage, error: usersError } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
      if (usersError) {
        return response({ error: "No se pudo verificar si el correo ya tiene una cuenta." }, 500);
      }
      existingUser = usersPage.users.find(user => user.email?.toLowerCase() === adminEmail);
      if (existingUser || usersPage.users.length < 1000) break;
    }

    if (!existingUser) {
      return response({ error: "Ese correo ya está registrado, pero no se pudo recuperar la cuenta. No se creó el club." }, 409);
    }

    const { data: managedMemberships, error: managedMembershipError } = await adminClient
      .from("organization_members")
      .select("id")
      .eq("user_id", existingUser.id)
      .in("role", ["club_admin", "superadmin"]);

    if (managedMembershipError) {
      return response({ error: "No se pudieron comprobar los permisos de la cuenta existente." }, 500);
    }
    if (managedMemberships?.length) {
      return response({ error: "Ese correo ya administra otro club. Usá un correo distinto para mantener separadas las organizaciones." }, 409);
    }

    activationType = "magiclink";
    inviteResult = await adminClient.auth.admin.generateLink({
      type: "magiclink",
      email: adminEmail,
    });
  }

  const inviteData = inviteResult.data;
  const inviteError = inviteResult.error;
  if (inviteError || !inviteData?.user?.id || !inviteData.properties?.hashed_token) {
    return response({
      error: "No se pudo generar el enlace de activación. No se creó el club; verificá el estado de la cuenta e intentá nuevamente.",
    }, 409);
  }

  const userId = inviteData.user.id;
  const createdAuthUser = activationType === "invite";
  const { data: organization, error: organizationError } = await adminClient
    .from("organizations")
    .insert({ name: organizationName, slug: organizationSlug, email: adminEmail })
    .select("id,name,slug")
    .single();

  if (organizationError || !organization) {
    if (createdAuthUser) await adminClient.auth.admin.deleteUser(userId);
    return response({ error: "No se pudo crear el club. No quedó activa la invitación." }, 500);
  }

  // organization_members.user_id references public.profiles(id), not auth.users(id).
  // Provision the profile explicitly because this project has no auth.users profile trigger.
  const { data: profileRows, error: profileError } = await adminClient
    .from("profiles")
    .upsert(
      { id: userId, display_name: adminEmail.split("@")[0] },
      { onConflict: "id", ignoreDuplicates: true },
    )
    .select("id");

  const createdProfile = Boolean(profileRows?.length);
  if (profileError) {
    await adminClient.from("organizations").delete().eq("id", organization.id);
    if (createdAuthUser) await adminClient.auth.admin.deleteUser(userId);
    return response({ error: "No se pudo preparar el perfil del administrador. Se revirtió el alta del club." }, 500);
  }

  const { error: memberError } = await adminClient
    .from("organization_members")
    .insert({ organization_id: organization.id, user_id: userId, role: "club_admin" });

  if (memberError) {
    await adminClient.from("organizations").delete().eq("id", organization.id);
    if (createdProfile) await adminClient.from("profiles").delete().eq("id", userId);
    if (createdAuthUser) await adminClient.auth.admin.deleteUser(userId);
    return response({ error: "No se pudo asignar el administrador. Se revirtió el alta del club." }, 500);
  }

  const activationUrl = new URL("/auth/activate", siteUrl);
  activationUrl.searchParams.set("token_hash", inviteData.properties.hashed_token);
  activationUrl.searchParams.set("type", activationType);

  return response({
    organization: { id: organization.id, name: organization.name, slug: organization.slug },
    invitedEmail: adminEmail,
    activationUrl: activationUrl.toString(),
    delivery: "manual_link",
    activationType,
  }, 201);
});
