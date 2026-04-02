/**
 * @file page.js
 * @description Punto de entrada del frontend.
 * Redirige al dashboard o al inicio de sesión según el estado de autenticación.
 */

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken } from "@/lib/auth";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const token = getAccessToken();
    router.replace(token ? "/dashboard" : "/login");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">
      Cargando el sistema...
    </div>
  );
}
