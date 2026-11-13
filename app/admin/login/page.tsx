"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { resolveManagedOrganizationContext } from "../../../lib/organization-context";

const INITIAL_SUPERADMIN_EMAIL = "briancoceresf@gmail.com";

function isInitialSuperadmin(email?: string | null) {
  return email?.trim().toLowerCase() === INITIAL_SUPERADMIN_EMAIL;
}

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [recoverySaving, setRecoverySaving] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [canBootstrap, setCanBootstrap] = useState(false);
  const [bootstrapSaving, setBootstrapSaving] = useState(false);
  const [organizationName, setOrganizationName] = useState("");
  const [organizationSlug, setOrganizationSlug] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    const client = supabase;
    if (!client) {
      setChecking(false);
      return;
    }

    client.auth.getUser().then(async ({ data, error: userError }) => {
      if (!mounted) return;
      if (!userError && data.user) {
        try {
          await resolveManagedOrganizationContext();
          if (mounted) {
            router.replace("/admin/operacion-pro");
            return;
          }
        } catch {
          if (!mounted) return;
          if (isInitialSuperadmin(data.user.email)) {
            setCanBootstrap(true);
            setEmail(data.user.email ?? INITIAL_SUPERADMIN_EMAIL);
            setError("La cuenta está autenticada. Falta crear la organización inicial.");
          } else {
            await client.auth.signOut({ scope: "local" });
            setError("Tu usuario no tiene una membresía administrativa activa.");
          }
        }
      }
      if (mounted) setChecking(false);
    }).catch(() => {
      if (mounted) {
        setError("No pudimos verificar la sesión. Volvé a intentarlo.");
        setChecking(false);
      }
    });

    return () => {
      mounted = false;
    };
  }, [router]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setRecoverySent(false);
    setCanBootstrap(false);
    if (!supabase) {
      setError("La autenticación no está configurada.");
      return;
    }

    setSaving(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError || !data.user) {
        setError("No pudimos iniciar sesión. Verificá tus credenciales.");
        return;
      }

      try {
        await resolveManagedOrganizationContext();
        router.replace("/admin/operacion-pro");
        router.refresh();
      } catch {
        if (isInitialSuperadmin(data.user.email)) {
          setCanBootstrap(true);
          setEmail(data.user.email ?? INITIAL_SUPERADMIN_EMAIL);
          setError("La cuenta está autenticada, pero todavía falta crear la organización inicial.");
          return;
        }
        await supabase.auth.signOut({ scope: "local" });
        setError("Tu usuario no tiene una membresía administrativa activa.");
      }
    } catch {
      setError("No pudimos iniciar sesión. Volvé a intentarlo.");
    } finally {
      setSaving(false);
    }
  };

  const bootstrapInitialOrganization = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!supabase || !canBootstrap) return;

    const name = organizationName.trim();
    const slug = organizationSlug.trim().toLowerCase();
    if (name.length < 2 || name.length > 100) {
      setError("El nombre de la organización debe tener entre 2 y 100 caracteres.");
      return;
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
      setError("El identificador debe usar letras minúsculas, números y guiones.");
      return;
    }

    setBootstrapSaving(true);
    try {
      const { data, error: bootstrapError } = await supabase.rpc("bootstrap_initial_superadmin", {
        p_organization_name: name,
        p_organization_slug: slug,
      });
      if (bootstrapError || !data) {
        setError("No se pudo crear la organización inicial. La base valida que el correo esté confirmado y que no exista otra organización.");
        return;
      }

      await resolveManagedOrganizationContext();
      router.replace("/admin/operacion-pro");
      router.refresh();
    } catch {
      setError("No se pudo verificar la organización creada. No se habilitó el acceso; revisaremos la membresía antes de continuar.");
    } finally {
      setBootstrapSaving(false);
    }
  };

  const requestPasswordRecovery = async () => {
    setError("");
    setRecoverySent(false);
    if (!supabase) {
      setError("La recuperación de contraseña no está disponible porque la autenticación todavía no está configurada.");
      return;
    }
    if (!email.trim()) {
      setError("Ingresá tu correo para solicitar la recuperación.");
      return;
    }

    setRecoverySaving(true);
    try {
      const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback`,
      });
      if (recoveryError) {
        setError("No pudimos enviar el correo de recuperación. Revisá la configuración de Auth e intentá nuevamente.");
        return;
      }
      setRecoverySent(true);
    } catch {
      setError("No pudimos enviar el correo de recuperación. Intentá nuevamente.");
    } finally {
      setRecoverySaving(false);
    }
  };

  if (checking) return <main style={{ padding: 32 }}>Verificando acceso…</main>;

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section style={{ width: "100%", maxWidth: 440, display: "grid", gap: 16 }}>
        <div>
          <strong>ARGENPADEL</strong>
          <h1>Acceso de administración</h1>
          <p>Esta zona contiene información y operaciones privadas del club.</p>
        </div>

        {!canBootstrap && (
          <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
            <label>
              Email
              <input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
            </label>
            <label>
              Contraseña
              <input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} />
            </label>
            <button type="submit" disabled={saving}>{saving ? "Ingresando…" : "Ingresar"}</button>
            <button type="button" onClick={requestPasswordRecovery} disabled={recoverySaving}>
              {recoverySaving ? "Enviando…" : "Recuperar contraseña"}
            </button>
          </form>
        )}

        {canBootstrap && (
          <form onSubmit={bootstrapInitialOrganization} style={{ display: "grid", gap: 16 }}>
            <p role="status">
              La cuenta inicial está autenticada. Este paso sólo se habilita para {INITIAL_SUPERADMIN_EMAIL};
              Supabase volverá a comprobar que el correo esté confirmado y que la base no tenga organizaciones previas.
            </p>
            <label>
              Nombre de la organización inicial
              <input required minLength={2} maxLength={100} value={organizationName} onChange={event => setOrganizationName(event.target.value)} />
            </label>
            <label>
              Identificador (slug)
              <input required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={organizationSlug} onChange={event => setOrganizationSlug(event.target.value.toLowerCase())} />
            </label>
            <button type="submit" disabled={bootstrapSaving}>
              {bootstrapSaving ? "Creando organización…" : "Crear organización inicial"}
            </button>
          </form>
        )}

        {error && <p role="alert">{error}</p>}
        {recoverySent && <p role="status">Si existe una cuenta asociada a ese correo, recibirá un enlace para restablecer la contraseña.</p>}
        <a href="/admin/primer-acceso">Configuración inicial del administrador principal</a>
      </section>
    </main>
  );
}
