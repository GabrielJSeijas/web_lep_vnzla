import Link from "next/link";
import type { ReactNode } from "react";
import { cerrarSesion } from "@/server/actions/admin/acceso";
import { requirePanel } from "@/server/auth/guardas";

const ENLACES = [
  ["/admin", "Resumen"],
  ["/admin/resultados", "Resultados de hoy"],
  ["/admin/preinscripciones", "Inscripciones"],
  ["/admin/equipos", "Equipos"],
  ["/admin/partidos", "Partidos"],
  ["/admin/ediciones", "Ediciones"],
  ["/admin/fase2", "Fase 2"],
  ["/admin/historial", "Historial"],
  ["/admin/sedes", "Sedes"],
  ["/admin/bolsa", "Bolsa"],
  ["/admin/patrocinio", "Patrocinantes"],
  ["/admin/cifras", "Cifras"],
  ["/admin/configuracion", "Configuración"],
  ["/admin/avisos", "Avisos y solicitudes"],
] as const;

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const sesion = await requirePanel();
  return (
    <div className="min-h-dvh bg-gris text-texto">
      <header className="bg-marino text-blanco">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/admin" className="inline-block py-2 text-lg font-extrabold">LEP · Panel</Link>
          <form action={cerrarSesion} className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline">{sesion.usuario}</span>
            <button className="rounded-lg border border-blanco/40 px-3 py-2 font-bold hover:bg-blanco/10">Salir</button>
          </form>
        </div>
        <nav aria-label="Panel" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3 text-sm font-bold">
          {[...ENLACES, ...(sesion.rol === "ADMIN" ? ([["/admin/usuarios", "Usuarios"]] as const) : [])].map(([href, texto]) => (
            <Link key={href} href={href} className="shrink-0 rounded-lg px-3 py-2 hover:bg-blanco/15">{texto}</Link>
          ))}
        </nav>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
