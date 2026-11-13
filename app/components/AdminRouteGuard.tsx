"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { resolveManagedOrganizationContext } from "../../lib/organization-context";
import { supabase } from "../../lib/supabase";

type AdminRouteGuardProps = { children: ReactNode };

export default function AdminRouteGuard({ children }: AdminRouteGuardProps) {
  const router = useRouter();
  // Local-only administration is a development convenience, never a
  // production authentication mode. Preview has Supabase enabled explicitly.
  const localAdminModeAllowed = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ARGENPADEL_E2E_LOCAL_AUTH === "true";
  const [authorized, setAuthorized] = useState(supabase === null && localAdminModeAllowed);
  const [checking, setChecking] = useState(supabase !== null);

  useEffect(() => {
    if (!supabase) {
      setAuthorized(localAdminModeAllowed);
      setChecking(false);
      return;
    }

    let mounted = true;

    const verifyAdmin = async () => {
      try {
        // Use the same database-backed membership boundary as login and data
        // access. A JWT app_metadata role alone is not tenant authorization.
        await resolveManagedOrganizationContext();
        if (mounted) setAuthorized(true);
      } catch {
        if (!mounted) return;
        setAuthorized(false);
        router.replace("/admin/login?error=forbidden");
      } finally {
        if (mounted) setChecking(false);
      }
    };

    void verifyAdmin();
    return () => {
      mounted = false;
    };
  }, [localAdminModeAllowed, router]);

  if (checking) {
    return (
      <main role="status" aria-live="polite" style={{ minHeight: "40vh", display: "grid", placeItems: "center" }}>
        Verificando permisos de administrador…
      </main>
    );
  }

  if (!authorized) {
    return (
      <main role="status" aria-live="polite" style={{ minHeight: "40vh", display: "grid", placeItems: "center" }}>
        {!supabase && !localAdminModeAllowed
          ? "Panel administrativo bloqueado: la autenticación segura no está habilitada en este entorno."
          : "Acceso restringido. Redirigiendo al inicio de sesión…" }
      </main>
    );
  }

  return children;
}
