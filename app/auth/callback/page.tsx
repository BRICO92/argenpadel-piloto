"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";

const allowedOtpTypes: EmailOtpType[] = ["invite", "recovery"];

export default function AuthCallback() {
  const router = useRouter();
  const [message, setMessage] = useState("Validando el enlace de acceso…");

  useEffect(() => {
    let active = true;

    const completeAuthentication = async () => {
      if (!supabase) {
        if (active) setMessage("La autenticación todavía no está habilitada en este entorno. No vuelvas a solicitar la invitación; el equipo debe completar primero la configuración.");
        return;
      }

      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get("code");
        const tokenHash = params.get("token_hash");
        const otpType = params.get("type");

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (tokenHash && otpType && allowedOtpTypes.includes(otpType as EmailOtpType)) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: otpType as EmailOtpType,
          });
          if (error) throw error;
        }

        // Supabase's default ConfirmationURL flow can return the session in the
        // URL fragment. The browser client detects and persists that session.
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) throw error ?? new Error("Missing authenticated user");

        if (active) router.replace("/admin/update-password");
      } catch {
        if (active) {
          setMessage("El enlace es inválido, venció o ya fue utilizado. Solicitá una nueva invitación cuando el administrador confirme que la configuración está lista.");
        }
      }
    };

    void completeAuthentication();
    return () => { active = false; };
  }, [router]);

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section style={{ width: "100%", maxWidth: 440, display: "grid", gap: 16 }}>
        <strong>ARGENPADEL</strong>
        <h1>Activación de cuenta</h1>
        <p role="status">{message}</p>
        <a href="/admin/login">Ir al acceso de administración</a>
      </section>
    </main>
  );
}
