"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { hasAdminRole } from "../../lib/admin-auth.mjs";
import { supabase } from "../../lib/supabase";

type AdminRouteGuardProps = { children: ReactNode };

export default function AdminRouteGuard({ children }: AdminRouteGuardProps) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(supabase === null);
  const [checking, setChecking] = useState(supabase !== null);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setAuthorized(true);
      setChecking(false);
      return;
    }

    let mounted = true;

    const verifyAdmin = async () => {
      try {
        const { data, error } = await client.auth.getUser();
        if (!mounted) return;

        if (error || !hasAdminRole(data.user)) {
          setAuthorized(false);
          router.replace("/admin/login?error=forbidden");
          return;
        }

        setAuthorized(true);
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
  }, [router]);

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
        Acceso restringido. Redirigiendo al inicio de sesión…
      </main>
    );
  }

  return children;
}
