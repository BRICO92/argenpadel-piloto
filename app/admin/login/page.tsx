"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { hasAdminRole } from "../../../lib/admin-auth.mjs";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    if (!supabase) {
      if (mounted) setChecking(false);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      if (data.user && hasAdminRole(data.user)) router.replace("/admin/operacion-pro");
      else {
        if (data.user) setError("Tu usuario está autenticado, pero no tiene permisos de administración.");
        setChecking(false);
      }
    });
    return () => { mounted = false; };
  }, [router]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!supabase) {
      setError("La autenticación no está configurada.");
      return;
    }
    setSaving(true);
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (authError || !data.user) {
      setError("No pudimos iniciar sesión. Verificá tus credenciales.");
      setSaving(false);
      return;
    }
    if (!hasAdminRole(data.user)) {
      await supabase.auth.signOut({ scope: "local" });
      setError("Tu usuario no tiene permisos de administración.");
      setSaving(false);
      return;
    }
    router.replace("/admin/operacion-pro");
    router.refresh();
  };

  if (checking) return <main style={{padding:32}}>Verificando acceso…</main>;

  return (
    <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24}}>
      <form onSubmit={submit} style={{width:"100%",maxWidth:420,display:"grid",gap:16}}>
        <div>
          <strong>ARGENPADEL</strong>
          <h1>Acceso de administración</h1>
          <p>Esta zona contiene información y operaciones privadas del club.</p>
        </div>
        <label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
        <label>Contraseña<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} /></label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={saving}>{saving ? "Ingresando…" : "Ingresar"}</button>
      </form>
    </main>
  );
}
