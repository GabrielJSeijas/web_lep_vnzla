import Link from "next/link";
import { Etiqueta, Tarjeta, Titulo } from "@/components/admin/ui";
import { SelectorSituacion } from "@/components/admin/SelectorSituacion";
import { enlaceCorto, rangoFechas } from "@/lib/formato";
import { cambiarSituacion } from "@/server/actions/admin/ediciones";
import { requirePanel } from "@/server/auth/guardas";
import { listarEdiciones } from "@/server/queries/admin/panel";
import { modoFase2, situacionesEdicion } from "@/server/queries/fase2";
import { CambiarFase } from "@/components/fase2/Controles";
import { AvisoDatosDePrueba, EtiquetaFase } from "@/components/fase2/Visuales";

export const metadata = { title: "Ediciones" };

export default async function Ediciones() {
  await requirePanel();
  const ediciones = await listarEdiciones();
  // Fase por edición (Fase 2): solo aparece cuando hay con qué operarla.
  const fases = modoFase2() === "mock" ? await situacionesEdicion() : null;
  return (
    <>
      <Titulo sub="Abre y cierra inscripciones cambiando la situación de cada parada.">Ediciones</Titulo>
      <Link href="/admin/ediciones/nueva" className="t-boton mb-5 inline-flex min-h-13 items-center rounded-lg bg-lima px-8 text-marino">
        Nueva edición
      </Link>
      {fases && <AvisoDatosDePrueba />}
      <div className="grid gap-4 md:grid-cols-2">
        {ediciones.map((e) => (
          <Tarjeta key={e.id} className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-marino">{e.ciudad}, {e.estado.nombre} · {e.numero}.ª</h2>
                {e.sede?.url && (
                  <a href={e.sede.url} target="_blank" rel="noopener noreferrer" className="block py-1 text-sm font-semibold break-all text-real underline underline-offset-2">
                    {enlaceCorto(e.sede.url)} ↗
                  </a>
                )}
                <p className="text-sm">{rangoFechas(e.fechaInicio, e.fechaFin)} · {e.sede?.nombre ?? "Sede por confirmar"}</p>
              </div>
              <Link href={`/admin/ediciones/${e.id}`} className="inline-block py-3 font-bold text-real underline">Editar</Link>
            </div>
            <div className="flex flex-wrap gap-2">
              <Etiqueta tono="lima">{e._count.equipos} equipos{e.cupoEquipos ? ` de ${e.cupoEquipos}` : ""}</Etiqueta>
              {e._count.preinscripciones > 0 && <Etiqueta tono="real">{e._count.preinscripciones} inscripciones nuevas</Etiqueta>}
            </div>
            <SelectorSituacion edicionId={e.id} actual={e.situacion} ciudad={e.ciudad} cambiar={cambiarSituacion} />
            {fases && fases[e.id] && (
              <div className="flex flex-col gap-2 border-t border-marino/10 pt-3">
                <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-marino">Fase de juego <EtiquetaFase situacion={fases[e.id]} /></p>
                <CambiarFase edicionId={e.id} ciudad={e.ciudad} actual={fases[e.id]} />
              </div>
            )}
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
