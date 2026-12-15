import Link from "next/link";
import { Etiqueta, Tarjeta, Titulo } from "@/components/admin/ui";
import { SelectorSituacion } from "@/components/admin/SelectorSituacion";
import { rangoFechas } from "@/lib/formato";
import { cambiarSituacion } from "@/server/actions/admin/ediciones";
import { requirePanel } from "@/server/auth/guardas";
import { listarEdiciones } from "@/server/queries/admin/panel";

export const metadata = { title: "Ediciones" };

export default async function Ediciones() {
  await requirePanel();
  const ediciones = await listarEdiciones();
  return (
    <>
      <Titulo sub="Abre y cierra inscripciones cambiando la situación de cada parada.">Ediciones</Titulo>
      <Link href="/admin/ediciones/nueva" className="t-boton mb-5 inline-flex min-h-13 items-center rounded-lg bg-lima px-8 text-marino">
        Nueva edición
      </Link>
      <div className="grid gap-4 md:grid-cols-2">
        {ediciones.map((e) => (
          <Tarjeta key={e.id} className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-marino">{e.ciudad}, {e.estado.nombre} · {e.numero}.ª</h2>
                <p className="text-sm">{rangoFechas(e.fechaInicio, e.fechaFin)} · {e.sede?.nombre ?? "Sede por confirmar"}</p>
              </div>
              <Link href={`/admin/ediciones/${e.id}`} className="font-bold text-real underline">Editar</Link>
            </div>
            <div className="flex flex-wrap gap-2">
              <Etiqueta tono="lima">{e._count.equipos} equipos{e.cupoEquipos ? ` de ${e.cupoEquipos}` : ""}</Etiqueta>
              {e._count.preinscripciones > 0 && <Etiqueta tono="real">{e._count.preinscripciones} preinscripciones nuevas</Etiqueta>}
            </div>
            <SelectorSituacion edicionId={e.id} actual={e.situacion} ciudad={e.ciudad} cambiar={cambiarSituacion} />
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
