import Link from "next/link";
import { Tarjeta, Titulo } from "@/components/admin/ui";
import { requirePanel } from "@/server/auth/guardas";
import { resumenPanel } from "@/server/queries/admin/panel";

export default async function Resumen() {
  await requirePanel();
  const r = await resumenPanel();
  const items = [
    ["/admin/preinscripciones?situacion=NUEVA", r.preNuevas, "preinscripciones nuevas"],
    ["/admin/resultados", r.partidosHoy, "partidos de hoy"],
    ["/admin/bolsa", r.bolsa, "publicaciones por revisar"],
    ["/admin/avisos", r.patro, "solicitudes de patrocinio"],
    ["/admin/avisos", r.avisos, "avisos «Notifícame» pendientes"],
  ] as const;
  return (
    <>
      <Titulo sub="Lo que necesita tu atención ahora.">Resumen</Titulo>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(([href, n, texto]) => (
          <Link key={texto} href={href}>
            <Tarjeta className="h-full transition hover:shadow-[0_10px_30px_rgb(22_41_110/0.15)]">
              <p className="text-4xl font-black text-marino">{n}</p>
              <p className="mt-1 text-sm font-semibold">{texto}</p>
            </Tarjeta>
          </Link>
        ))}
      </div>
    </>
  );
}
