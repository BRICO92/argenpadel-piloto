"use client";

import { FormEvent, useState } from "react";
import { supabase } from "../../../lib/supabase";

type BootstrapLink = {
  email: string;
  activationUrl: string;
  activationType: "invite" | "magiclink";
  delivery: "manual_link";
};

export default function InitialSuperadminAccessPage() {
  const [setupToken, setSetupToken] = useState("");
  const [link, setLink] = useState<BootstrapLink | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const generateLink = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setLink(null);
    setCopied(false);
    if (!supabase) {
      setError("La conexión segura todavía no está habilitada en este entorno.");
      return;
    }
    if (setupToken.length < 32) {
      setError("El código debe tener al menos 32 caracteres.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("initial-superadmin-bootstrap-link", {
        body: {},
        headers: { "x-bootstrap-token": setupToken },
      });
      if (invokeError) throw invokeError;
      if (!data?.activationUrl || data.email !== "briancoceresf@gmail.com") {
        throw new Error(data?.error || "No se recibió un enlace inicial válido.");
      }
      setLink(data as BootstrapLink);
      setSetupToken("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo generar el enlace inicial.");
    } finally {
      setLoading(false);
    }
  };

  const copyLink = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.activationUrl);
      setCopied(true);
    } catch {
      setError("No se pudo copiar automáticamente. Seleccioná el enlace y copialo manualmente.");
    }
  };

  const openEmail = () => {
    if (!link) return;
    const subject = encodeURIComponent("Activación inicial de ArgenPadel");
    const body = encodeURIComponent(
      `Este es el enlace personal para activar la cuenta inicial de ArgenPadel. Abrilo y presioná “Activar cuenta”. Después podrás crear tu contraseña e ingresar al panel para completar el bootstrap del primer club.\n\n${link.activationUrl}\n\nEl enlace es de un solo uso; no lo compartas.`
    );
    window.location.href = `mailto:${encodeURIComponent(link.email)}?subject=${subject}&body=${body}`;
  };

  return (
    <main style={{ maxWidth: 620, margin: "48px auto", padding: 24, display: "grid", gap: 18 }}>
      <strong>ARGENPADEL · CONFIGURACIÓN INICIAL</strong>
      <h1>Activar administrador principal</h1>
      <p>Este paso sólo funciona mientras no exista ningún usuario adicional, club ni membresía. El código de activación se guarda en Supabase y no se incluye en la dirección web.</p>
      <form onSubmit={generateLink} style={{ display: "grid", gap: 12 }}>
        <label style={{ display: "grid", gap: 6 }}>
          Código de activación inicial
          <input type="password" autoComplete="off" required minLength={32} value={setupToken} onChange={event => setSetupToken(event.target.value)} />
        </label>
        <button type="submit" disabled={loading}>{loading ? "Generando enlace seguro…" : "Generar enlace de activación"}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {link && (
        <section aria-live="polite" style={{ display: "grid", gap: 12, padding: 18, border: "1px solid #8aa5c8", borderRadius: 12 }}>
          <h2>Enlace inicial generado</h2>
          <p>Destinatario autorizado: <strong>{link.email}</strong>.</p>
          <textarea readOnly rows={4} value={link.activationUrl} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button type="button" onClick={copyLink}>{copied ? "Enlace copiado" : "Copiar enlace"}</button>
            <button type="button" onClick={openEmail}>Preparar correo</button>
          </div>
          <small>El correo no se envía automáticamente: se abre tu aplicación de correo para que lo envíes vos. La verificación ocurre sólo cuando presionás “Activar cuenta”, no al previsualizar el enlace.</small>
        </section>
      )}
      <a href="/admin/login">Ir al acceso de administración</a>
    </main>
  );
}
