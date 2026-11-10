"use client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";
import { hasAdminRole } from "../../../lib/admin-auth.mjs";

export default function AdminUpdatePassword() {
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    const client = supabase;
    if (!client) { setError("La autenticación todavía no está configurada."); setChecking(false); return; }
    client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;
      const user = data.session?.user;
      if (sessionError || !user) {
        setError("El enlace de recuperación venció o no es válido. Solicitá uno nuevo desde el acceso de administración.");
      } else if (!hasAdminRole(user)) {
        setError("Este usuario no tiene permisos para cambiar la contraseña de administración.");
        void client.auth.signOut({ scope: "local" });
      } else setAuthorized(true);
      setChecking(false);
    }).catch(() => {
      if (!mounted) return;
      setError("No pudimos verificar el enlace. Solicitá uno nuevo desde el acceso de administración.");
      setChecking(false);
    });
    return () => { mounted = false; };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError("");
    if (!supabase || !authorized) return;
    if (password.length < 12) { setError("La contraseña debe tener al menos 12 caracteres."); return; }
    if (password !== confirmation) { setError("Las contraseñas no coinciden."); return; }
    setSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) { setError("No pudimos actualizar la contraseña. Revisá los requisitos e intentá nuevamente."); return; }
      await supabase.auth.signOut({ scope: "local" });
      setCompleted(true); setPassword(""); setConfirmation("");
    } catch { setError("No pudimos actualizar la contraseña. Intentá nuevamente."); }
    finally { setSaving(false); }
  };

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section style={{ width: "100%", maxWidth: 420, display: "grid", gap: 16 }}>
        <div><strong>ARGENPADEL</strong><h1>Restablecer contraseña</h1><p>Elegí una contraseña nueva para tu acceso de administración.</p></div>
        {checking && <p role="status">Verificando enlace…</p>}
        {!checking && error && <p role="alert">{error}</p>}
        {!checking && authorized && !completed && (
          <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
            <label>Nueva contraseña<input type="password" autoComplete="new-password" minLength={12} required value={password} onChange={event => setPassword(event.target.value)} /></label>
            <label>Repetir contraseña<input type="password" autoComplete="new-password" minLength={12} required value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
            <p>Usá al menos 12 caracteres.</p>
            <button type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar contraseña"}</button>
          </form>
        )}
        {completed && <div><p role="status">La contraseña se actualizó correctamente. Volvé a ingresar con tu nueva contraseña.</p><Link href="/admin/login">Ir al acceso de administración</Link></div>}
        {!checking && !authorized && <Link href="/admin/login">Volver al acceso de administración</Link>}
      </section>
    </main>
  );
}
