"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import { cerrarSesionEquipo } from "@/server/actions/admin/acceso";

export interface EquipoShellDatos {
  nombre: string;
  logoUrl: string | null;
  categoria?: string;
  /** Ej. "Caracas · 3era edición · 2026" */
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
  mostrarTorneo = true,
  children,
}: {
  mi: EquipoShellDatos | null;
  usuario: string;
  mostrarTorneo?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const ultimoRefrescoRef = useRef(0);
  const pestanasVisibles = mostrarTorneo
    ? PESTANAS
    : [{ href: "/equipo", texto: "Mi inscripción", exacta: true } as const];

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
    <div className="min-h-dvh bg-[#f2f4f9] text-[#16296e]">
      <header className="bg-gradient-to-r from-[#0f2147] via-[#16296e] to-[#1e45ae] text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link href="/equipo" className="shrink-0" aria-label="Ir a Mi Equipo">
              <Logo color="blanco" className="h-10 w-auto sm:h-11" />
            </Link>

            <span
              aria-hidden
              className="h-9 w-[3px] shrink-0 rounded-full bg-[#c3e72e]"
            />

            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              {mi ? (
                <LogoEquipoEquilibrado
                  nombre={mi.nombre}
                  logoUrl={mi.logoUrl}
                  tamano="sm"
                  className="sm:h-11 sm:w-16"
                />
              ) : null}
              <div className="min-w-0">
                <Link href="/equipo" className="block truncate text-sm font-black leading-tight text-white sm:text-base">
                  {mi?.nombre ?? "Mi equipo"}
                </Link>
                <p className="truncate text-[11px] font-semibold text-white/75 sm:text-xs">
                  {mi
                    ? [mi.categoria, mi.parada].filter(Boolean).join(" · ")
                    : usuario}
                </p>
              </div>
            </div>
          </div>

          <form action={cerrarSesionEquipo}>
            <button
              type="submit"
              className="min-h-10 shrink-0 cursor-pointer rounded-lg border border-white/35 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20 sm:px-3.5 sm:text-sm"
            >
              Salir
            </button>
          </form>
        </div>

        <nav aria-label="Secciones de mi equipo" className="mx-auto flex max-w-6xl gap-1 px-4 sm:px-6">
          {pestanasVisibles.map((p) => {
            const activa = p.exacta ? pathname === p.href : pathname === p.href || pathname.startsWith(`${p.href}/`);
            return (
              <Link
                key={p.href}
                href={p.href}
                aria-current={activa ? "page" : undefined}
                className={`flex min-h-11 flex-1 items-center justify-center border-b-4 px-2 text-center text-sm font-black transition sm:flex-none sm:px-5 ${
                  activa
                    ? "border-[#c3e72e] text-[#c3e72e]"
                    : "border-transparent text-white/75 hover:text-white"
                }`}
              >
                {p.texto}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 pb-24 sm:px-6">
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
