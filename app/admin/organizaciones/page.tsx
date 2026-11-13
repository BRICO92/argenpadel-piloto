"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";
import { resolveManagedOrganizationContext } from "../../../lib/organization-context";

type CreatedInvite = {
  organization: { id: string; name: string; slug: string };
  invitedEmail: string;
  activationUrl: string;
  delivery: "manual_link";
  activationType: "invite" | "magiclink";
};

export default function OrganizationInvitationsPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [organizationName, setOrganizationName] = useState("");
  const [organizationSlug, setOrganizationSlug] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [error, setError] = useState("");
  const [invite, setInvite] = useState<CreatedInvite | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (!supabase) {
        if (active) setChecking(false);
        return;
      }
      try {
        const context = await resolveManagedOrganizationContext();
        if (context.role !== "superadmin") {
          router.replace("/admin/operacion-pro");
          return;
        }
      } catch {
        router.replace("/admin/login?error=forbidden");
        return;
      } finally {
        if (active) setChecking(false);
      }
    };
    void verify();
    return () => { active = false; };
  }, [router]);

  const createOrganizationInvite = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setInvite(null);
    setCopied(false);
    if (!supabase) {
      setError("La conexión segura todavía no está habilitada en este entorno.");
      return;
    }

    setSaving(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("superadmin-create-organization", {
        body: {
          organizationName: organizationName.trim(),
          organizationSlug: organizationSlug.trim().toLowerCase(),
          adminEmail: adminEmail.trim().toLowerCase(),
        },
      });
      if (invokeError) throw invokeError;
      if (!data?.activationUrl || !data?.organization?.id) {
        throw new Error(data?.error || "La función no devolvió una invitación válida.");
      }
      setInvite(data as CreatedInvite);
      setOrganizationName("");
      setOrganizationSlug("");
      setAdminEmail("");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "No se pudo crear la invitación.";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const copyActivationLink = async () => {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.activationUrl);
      setCopied(true);
    } catch {
      setError("El navegador no permitió copiar el enlace. Seleccionalo y copialo manualmente.");
    }
  };

  const regenerateInvitation = async () => {
    if (!supabase || !invite || saving) return;
    setSaving(true);
    setError("");
    setCopied(false);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("superadmin-create-organization", {
        body: {
          organizationSlug: invite.organization.slug,
          adminEmail: invite.invitedEmail,
          resendInvitation: true,
        },
      });
      if (invokeError) throw invokeError;
      if (!data?.activationUrl) throw new Error(data?.error || "No se pudo regenerar el enlace.");
      setInvite(data as CreatedInvite);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo regenerar el enlace.");
    } finally {
      setSaving(false);
    }
  };

  const openEmailDraft = () => {
    if (!invite) return;
    const subject = encodeURIComponent("Tu acceso a ArgenPadel");
    const body = encodeURIComponent(
      `Hola, te compartimos el acceso de administrador a ${invite.organization.name} en ArgenPadel.\n\nAbrí este enlace y presioná “Activar cuenta” para ingresar a ArgenPadel:\n${invite.activationUrl}\n\nSi no esperabas esta invitación, podés ignorar este mensaje.`
    );
    window.location.href = `mailto:${encodeURIComponent(invite.invitedEmail)}?subject=${subject}&body=${body}`;
  };

  if (checking) return <main style={{ padding: 32 }}>Verificando permisos…</main>;

  if (!supabase) {
    return (
      <main style={{ maxWidth: 720, margin: "48px auto", padding: 24 }}>
        <h1>Alta de clubes e invitaciones</h1>
        <p role="alert">La autenticación segura no está habilitada en este entorno.</p>
        <Link href="/admin/login">Volver al acceso</Link>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 720, margin: "48px auto", padding: 24, display: "grid", gap: 20 }}>
      <header>
        <Link href="/admin/operacion-pro">← Operación PRO</Link>
        <h1>Alta de clubes e invitaciones</h1>
        <p>Creá el espacio de un nuevo club y asigná su primer administrador.</p>
      </header>

      <form onSubmit={createOrganizationInvite} style={{ display: "grid", gap: 14, padding: 20, border: "1px solid #d8dce3", borderRadius: 14 }}>
        <label style={{ display: "grid", gap: 6 }}>
          Nombre del club
          <input required minLength={2} maxLength={100} value={organizationName} onChange={e => setOrganizationName(e.target.value)} />
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          Identificador único
          <input required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={organizationSlug} onChange={e => setOrganizationSlug(e.target.value.toLowerCase())} placeholder="club-del-parque" />
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          Correo del primer administrador
          <input type="email" required maxLength={254} autoComplete="email" value={adminEmail} onChange={e => setAdminEmail(e.target.value)} />
        </label>
        <button type="submit" disabled={saving} style={{ padding: 12, borderRadius: 8, cursor: saving ? "wait" : "pointer" }}>
          {saving ? "Creando club e invitación…" : "Crear club e invitación"}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}

      {invite && (
        <section aria-live="polite" style={{ display: "grid", gap: 12, padding: 20, border: "1px solid #8aa5c8", borderRadius: 14 }}>
          <h2>Invitación preparada</h2>
          <p><strong>{invite.organization.name}</strong> quedó creado y <strong>{invite.invitedEmail}</strong> quedó asignado como administrador.</p>
          <p>Para evitar que un sistema automático del correo consuma el enlace antes que la persona, la invitación se entrega como enlace de activación. La persona debe abrirlo y presionar “Activar cuenta”. Si es una cuenta nueva, después podrá crear su contraseña; si ya tenía cuenta, ingresará con ella.</p>
          <label style={{ display: "grid", gap: 6 }}>
            Enlace personal de activación
            <textarea readOnly rows={4} value={invite.activationUrl} />
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button type="button" onClick={copyActivationLink}>{copied ? "Enlace copiado" : "Copiar enlace"}</button>
            <button type="button" onClick={openEmailDraft}>Preparar correo</button>
            <button type="button" onClick={regenerateInvitation} disabled={saving}>{saving ? "Generando…" : "Generar enlace nuevo"}</button>
          </div>
          <small>El enlace es de un solo uso. Compartilo únicamente con la persona invitada. No lo publiques ni lo envíes a un grupo.</small>
        </section>
      )}
    </main>
  );
}
