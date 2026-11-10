"use client";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { resolveManagedOrganizationContext } from "../../../lib/organization-context";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [recoverySaving, setRecoverySaving] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    if (!supabase) { setChecking(false); return; }
    supabase.auth.getUser().then(async ({ data, error: userError }) => {
      if (!mounted) return;
      if (!userError && data.user) {
        try {
          await resolveManagedOrganizationContext();
          if (mounted) { router.replace("/admin/operacion-pro"); return; }
        } catch {
          if (mounted) setError("Tu usuario está autenticado, pero no tiene una membresía administrativa activa.");
        }
      }
      if (mounted) setChecking(false);
    }).catch(() => {
      if (mounted) { setError("No pudimos verificar la sesión. Volvé a intentarlo."); setChecking(false); }
    });
    return () => { mounted = false; };
  }, [router]);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(""); setRecoverySent(false);
    if (!supabase) { setError("La autenticación no está configurada."); return; }
    setSaving(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError || !data.user) { setError("No pudimos iniciar sesión. Verificá tus credenciales."); return; }
      try {
        await resolveManagedOrganizationContext();
      } catch {
        await supabase.auth.signOut({ scope: "local" });
        setError("Tu usuario no tiene una membresía administrativa activa."); return;
      }
      router.replace("/admin/operacion-pro"); router.refresh();
    } catch { setError("No pudimos iniciar sesión. Volvé a intentarlo."); }
    finally { setSaving(false); }
  };

  const requestPasswordRecovery = async () => {
    setError(""); setRecoverySent(false);
    if (!supabase) { setError("La recuperación de contraseña no está disponible porque la autenticación todavía no está configurada."); return; }
    if (!email.trim()) { setError("Ingresá tu correo para solicitar la recuperación."); return; }
    setRecoverySaving(true);
    try {
      const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback`,
      });
      if (recoveryError) { setError("No pudimos enviar el correo de recuperación. Revisá la configuración de Auth e intentá nuevamente."); return; }
      setRecoverySent(true);
    } catch { setError("No pudimos enviar el correo de recuperación. Intentá nuevamente."); }
    finally { setRecoverySaving(false); }
  };

  if (checking) return <main style={{ padding: 32 }}>Verificando acceso…</main>;
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <form onSubmit={submit} style={{ width: "100%", maxWidth: 420, display: "grid", gap: 16 }}>
        <div><strong>ARGENPADEL</strong><h1>Acceso de administración</h1><p>Esta zona contiene información y operaciones privadas del club.</p></div>
        <label>Email<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
        <label>Contraseña<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
        {error && <p role="alert">{error}</p>}
        {recoverySent && <p role="status">Si existe una cuenta asociada a ese correo, recibirá un enlace para restablecer la contraseña.</p>}
        <button type="submit" disabled={saving}>{saving ? "Ingresando…" : "Ingresar"}</button>
        <button type="button" onClick={requestPasswordRecovery} disabled={recoverySaving}>{recoverySaving ? "Enviando…" : "Recuperar contraseña"}</button>
      </form>
    </main>
  );
}
