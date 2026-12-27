"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import { cerrarSesionEquipo } from "@/server/actions/admin/acceso";

export interface EquipoShellDatos {
  nombre: string;
  logoUrl: string | null;
  /** Ej. "Caracas · Parada 3 · 2027" */
  parada: string;
}

const PESTANAS = [
  { href: "/equipo", texto: "Mi Equipo", exacta: true },
  { href: "/equipo/rivales", texto: "Mis Rivales", exacta: false },
  { href: "/equipo/torneo", texto: "Torneo", exacta: false },
] as const;

export function EquipoShell({
  mi,
  usuario,
  children,
}: {
  mi: EquipoShellDatos | null;
  usuario: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const ultimoRefrescoRef = useRef(0);

  // Refresco automático sin botón: al volver a la pestaña y cada 45s mientras esté visible.
  useEffect(() => {
    const INTERVALO_MS = 45_000;
    const ENFRIAMIENTO_MS = 5_000;
    ultimoRefrescoRef.current = Date.now();

    function refrescar() {
      if (document.visibilityState !== "visible") return;
      const ahora = Date.now();
      if (ahora - ultimoRefrescoRef.current < ENFRIAMIENTO_MS) return;
      ultimoRefrescoRef.current = ahora;
      router.refresh();
    }

    const id = window.setInterval(refrescar, INTERVALO_MS);
    document.addEventListener("visibilitychange", refrescar);
    window.addEventListener("focus", refrescar);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", refrescar);
      window.removeEventListener("focus", refrescar);
    };
  }, [router]);

  return (
    <div className="min-h-dvh bg-[#f4f6fa] text-[#0f2147]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          {mi ? (
            <LogoEquipoEquilibrado nombre={mi.nombre} logoUrl={mi.logoUrl} tamano="md" sinBorde />
          ) : null}
          <div className="min-w-0 flex-1">
            <Link href="/equipo" className="block truncate text-base font-black leading-tight text-[#0f2147]">
              {mi?.nombre ?? "Mi equipo"}
            </Link>
            <p className="truncate text-xs font-semibold text-slate-500">
              {mi?.parada ?? usuario}
            </p>
          </div>
          <form action={cerrarSesionEquipo}>
            <button
              type="submit"
              className="min-h-11 shrink-0 cursor-pointer rounded-lg bg-[#0f2147] px-3 text-sm font-bold text-white hover:bg-[#1a3266]"
            >
              Salir
            </button>
          </form>
        </div>

        <nav aria-label="Secciones de mi equipo" className="mx-auto flex max-w-4xl gap-1 px-4">
          {PESTANAS.map((p) => {
            const activa = p.exacta ? pathname === p.href : pathname === p.href || pathname.startsWith(`${p.href}/`);
            return (
              <Link
                key={p.href}
                href={p.href}
                aria-current={activa ? "page" : undefined}
                className={`flex min-h-11 flex-1 items-center justify-center border-b-4 px-2 text-center text-sm font-black sm:flex-none sm:px-5 ${
                  activa
                    ? "border-[#c4f200] text-[#0f2147]"
                    : "border-transparent text-slate-500 hover:text-[#0f2147]"
                }`}
              >
                {p.texto}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-5 pb-24">
        {mi ? (
          children
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm font-semibold text-slate-600">
            Tu usuario todavía no tiene un equipo asignado.
          </p>
        )}
      </main>
    </div>
  );
}
