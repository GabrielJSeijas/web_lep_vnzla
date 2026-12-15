import Link from "next/link";
import type { ReactNode } from "react";
import { cerrarSesionEquipo } from "@/server/actions/admin/acceso";
import { requireEquipo } from "@/server/auth/guardas";

const ENLACES = [
  ["/equipo", "Resumen"],
  ["/equipo/tabla", "Tabla"],
  ["/equipo/calendario", "Calendario"],
  ["/equipo/nomina", "Mi nómina"],
] as const;

export default async function AreaEquipo({ children }: { children: ReactNode }) {
  const sesion = await requireEquipo();
  return (
    <div className="min-h-dvh bg-gris text-texto">
      <header className="bg-marino text-blanco">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/equipo" className="text-lg font-extrabold">LEP · Mi equipo</Link>
          <form action={cerrarSesionEquipo} className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline">{sesion.usuario}</span>
            <button className="min-h-11 rounded-lg border border-blanco/40 px-3 font-bold hover:bg-blanco/10">Salir</button>
          </form>
        </div>
        <nav aria-label="Mi equipo" className="mx-auto flex max-w-4xl gap-1 overflow-x-auto px-4 pb-3 text-sm font-bold">
          {ENLACES.map(([href, texto]) => (
            <Link key={href} href={href} className="shrink-0 rounded-lg px-3 py-3 hover:bg-blanco/15">{texto}</Link>
          ))}
        </nav>
      </header>
      <div className="mx-auto max-w-4xl px-4 py-6 pb-24">{children}</div>
    </div>
  );
}
