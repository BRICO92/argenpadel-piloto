"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

export default function ActivateInvitationPage() {
  const router = useRouter();
  const [tokenHash, setTokenHash] = useState("");
  const [activationType, setActivationType] = useState<"invite" | "magiclink">("invite");
  const [message, setMessage] = useState("Preparando la activación segura…");
  const [ready, setReady] = useState(false);
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token_hash") || "";
    const type = params.get("type");
    if (!supabase) {
      setMessage("La autenticación todavía no está habilitada en este entorno.");
      return;
    }
    if (!token || (type !== "invite" && type !== "magiclink")) {
      setMessage("El enlace de invitación está incompleto o no corresponde a una invitación.");
      return;
    }
    setTokenHash(token);
    setActivationType(type);
    setReady(true);
    setMessage("Tu invitación está lista. Activá la cuenta para confirmar el correo y continuar.");
  }, []);

  const activate = async () => {
    if (!supabase || !tokenHash || activating) return;
    setActivating(true);
    setMessage("Validando tu invitación…");
    try {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: activationType });
      if (error) throw error;
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user) throw userError ?? new Error("No se pudo validar la sesión.");
      router.replace(activationType === "invite" ? "/admin/update-password" : "/admin/operacion-pro");
      router.refresh();
    } catch {
      setReady(false);
      setMessage("El enlace venció, ya fue utilizado o no es válido. Pedile al administrador que genere una nueva invitación.");
    } finally {
      setActivating(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section style={{ width: "100%", maxWidth: 480, display: "grid", gap: 16 }}>
        <strong>ARGENPADEL</strong>
        <h1>Activar cuenta</h1>
        <p role="status" aria-live="polite">{message}</p>
        {ready && (
          <button type="button" onClick={activate} disabled={activating} style={{ padding: 14, borderRadius: 8 }}>
            {activating ? "Activando…" : "Activar cuenta"}
          </button>
        )}
        <a href="/admin/login">Ir al acceso de administración</a>
      </section>
    </main>
  );
}
