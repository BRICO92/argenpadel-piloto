import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.118.0";

const ALLOWED_ORIGINS = new Set([
  "https://argenpadel-piloto.vercel.app",
  "https://argenpadel-piloto-git-fix-stage7-org-93f2bf-briancoceresf-8009.vercel.app",
]);

function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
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
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Origin": origin,
    "Vary": "Origin",
  };
}

function reply(body: Record<string, unknown>, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function validSlug(value: unknown): value is string {
  return typeof value === "string" && value.length <= 80 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(value);
}

function validId(value: unknown): value is string {
  return (typeof value === "string" || typeof value === "number")
    && String(value).length > 0
    && String(value).length <= 128
    && /^[a-zA-Z0-9_-]+$/.test(String(value));
}

type PublicReadAdmin = SupabaseClient<any, "public", "public", any, any>;

async function resolveOrganization(admin: PublicReadAdmin, slug: unknown) {
  let query = admin.from("organizations").select("id,slug,name,is_active").eq("is_active", true);
  if (slug !== undefined && slug !== null && slug !== "") {
    if (!validSlug(slug)) throw new Error("INVALID_ORGANIZATION_SLUG");
    query = query.eq("slug", slug);
  } else {
    // Backward compatibility is allowed only while exactly one active club exists.
    const { data, error } = await query.limit(2);
    if (error) throw new Error("ORGANIZATION_LOOKUP_FAILED");
    if (!data || data.length !== 1) throw new Error("ORGANIZATION_SLUG_REQUIRED");
    return data[0];
  }
  const { data, error } = await query.maybeSingle();
  if (error) throw new Error("ORGANIZATION_LOOKUP_FAILED");
  if (!data) throw new Error("ORGANIZATION_NOT_FOUND");
  return data;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  if (!isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: "Origen no autorizado." }), {
      status: 403,
      headers: { "Content-Type": "application/json", "Vary": "Origin" },
    });
  }
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return reply({ error: "Método no permitido." }, 405, origin);

  const contentLength = Number(req.headers.get("Content-Length") || 0);
  if (contentLength > 8192) return reply({ error: "Solicitud demasiado grande." }, 413, origin);

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 8192) return reply({ error: "Solicitud demasiado grande." }, 413, origin);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("INVALID_BODY");
    body = parsed as Record<string, unknown>;
  } catch {
    return reply({ error: "Solicitud inválida." }, 400, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return reply({ error: "Servicio no configurado." }, 503, origin);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    switch (body.kind) {
      case "organizations": {
        const { data, error } = await admin.from("organizations")
          .select("slug,name,logo_url,city,province")
          .eq("is_active", true).order("name", { ascending: true }).limit(100);
        if (error) throw new Error("PUBLIC_READ_FAILED");
        return reply({ data: (data || []).filter((item) => validSlug(item.slug)) }, 200, origin);
      }
      case "court_availability": {
        const { data, error } = await admin.from("public_court_availability")
          .select("id,date,time,court,duration,status,organization_name")
          .order("date", { ascending: true }).order("time", { ascending: true }).limit(100);
        if (error) throw new Error("PUBLIC_READ_FAILED");
        return reply({ data: (data || []).map((slot) => ({
          id: slot.id, date: slot.date, time: slot.time, court: slot.court,
          duration: slot.duration, status: slot.status, organization_name: slot.organization_name,
        })) }, 200, origin);
      }
      case "open_matches": {
        const { data, error } = await admin.from("public_open_matches")
          .select("id,date,time,court,level,club,organization_name,player_count,spots,status,duration")
          .order("date", { ascending: true })
          .order("time", { ascending: true })
          .limit(100);
        if (error) throw new Error("PUBLIC_READ_FAILED");
        return reply({ data: (data || []).map((row) => ({
          id: row.id, date: row.date, time: row.time, court: row.court, level: row.level,
          club: row.club || row.organization_name, player_count: row.player_count,
          spots: row.spots, status: row.status, duration: row.duration,
        })) }, 200, origin);
      }
      case "gallery": {
        const organization = await resolveOrganization(admin, body.organizationSlug);
        const [{ data: photos, error: photosError }] = await Promise.all([
          admin.from("gallery_photos").select("id,category,title,public_url,created_at")
            .eq("organization_id", organization.id).eq("active", true)
            .order("created_at", { ascending: false }).limit(60),
        ]);
        if (photosError) throw new Error("PUBLIC_READ_FAILED");
        const safePhotos = (photos || []).flatMap((photo) => {
          const url = typeof photo.public_url === "string" ? photo.public_url : "";
          try {
            if (new URL(url).protocol !== "https:") return [];
          } catch { return []; }
          return [{ id: photo.id, category: photo.category, title: photo.title, public_url: url }];
        });
        return reply({ organization: { slug: organization.slug, name: organization.name }, photos: safePhotos }, 200, origin);
      }
      case "tournament": {
        if (!validId(body.tournamentId)) return reply({ error: "Torneo inválido." }, 400, origin);
        const organization = await resolveOrganization(admin, body.organizationSlug);
        const [registryResult, stateResult] = await Promise.all([
          admin.from("public_tournament_registry")
            .select("organization_id,organization_slug,organization_name,id,name,type,category,gender,phase,created_at,courts,config")
            .eq("organization_id", organization.id).eq("id", String(body.tournamentId)).maybeSingle(),
          admin.from("public_tournament_state")
            .select("organization_id,organization_slug,organization_name,tournament_id,phase,tournament,fixture,results,schedule,knockout")
            .eq("organization_id", organization.id).eq("tournament_id", String(body.tournamentId)).maybeSingle(),
        ]);
        if (registryResult.error || stateResult.error) throw new Error("PUBLIC_READ_FAILED");
        if (!registryResult.data || !stateResult.data) return reply({ error: "El torneo no está publicado o no existe." }, 404, origin);
        if (registryResult.data.organization_id !== stateResult.data.organization_id) {
          return reply({ error: "El torneo solicitado no pertenece al club indicado." }, 404, origin);
        }
        return reply({ registry: registryResult.data, state: stateResult.data }, 200, origin);
      }
      case "archives": {
        const organization = await resolveOrganization(admin, body.organizationSlug);
        const { data, error } = await admin.from("public_tournament_archives")
          .select("id,name,finalized_at,config,champion,fixture,results,knockout_match_count")
          .eq("organization_id", organization.id)
          .order("finalized_at", { ascending: true }).limit(100);
        if (error) throw new Error("PUBLIC_READ_FAILED");
        return reply({ organization: { slug: organization.slug, name: organization.name }, data: data || [] }, 200, origin);
      }
      default:
        return reply({ error: "Operación pública no permitida." }, 400, origin);
    }
  } catch (error) {
    const code = error instanceof Error ? error.message : "PUBLIC_READ_FAILED";
    if (code === "INVALID_ORGANIZATION_SLUG") return reply({ error: "Identificador de club inválido." }, 400, origin);
    if (code === "ORGANIZATION_SLUG_REQUIRED") return reply({ error: "El enlace debe identificar el club para evitar mezclar datos entre organizaciones." }, 409, origin);
    if (code === "ORGANIZATION_NOT_FOUND") return reply({ error: "Club no encontrado." }, 404, origin);
    return reply({ error: "No se pudieron cargar los datos públicos." }, 500, origin);
  }
});
