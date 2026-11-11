"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

export default function ConfirmInvitePage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!supabase) {
      setError("La autenticación no está habilitada en este entorno.");
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedToken = token.replace(/\\s+/g, "");

    if (!normalizedEmail || !normalizedToken) {
      setError("Ingresá el correo invitado y el código recibido.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: verificationError } = await supabase.auth.verifyOtp({
        email: normalizedEmail,
        token: normalizedToken,
        type: "invite",
      });

      if (verificationError || !data.user || !data.session) {
        setError("El código es inválido, venció o ya fue utilizado. Solicitá una nueva invitación cuando el administrador confirme que la configuración está lista.");
        return;
      }

      router.replace("/admin/update-password");
    } catch {
      setError("No pudimos validar la invitación. Revisá el correo y el código e intentá nuevamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section style={{ width: "100%", maxWidth: 440, display: "grid", gap: 16 }}>
        <div>
          <strong>ARGENPADEL</strong>
          <h1>Activar invitación</h1>
          <p>Ingresá el correo al que llegó la invitación y el código de verificación del mensaje. No compartas ese código con nadie.</p>
        </div>
        <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
          <label>
            Correo electrónico
            <input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
          </label>
          <label>
            Código de invitación
            <input type="text" inputMode="numeric" autoComplete="one-time-code" required value={token} onChange={event => setToken(event.target.value)} />
          </label>
          {error && <p role="alert">{error}</p>}
          <button type="submit" disabled={submitting}>{submitting ? "Validando…" : "Validar invitación"}</button>
        </form>
        <a href="/admin/login">Volver al acceso de administración</a>
      </section>
    </main>
  );
}
