import type { Metadata } from "next";
import { Titulo } from "@/components/admin/ui";
import { SelectorCategoria, TarjetaPartidoEquipo, Vacio } from "@/components/equipo/Piezas";
import { AgendaEquipo } from "@/components/fase2/AgendaEquipo";
import { requireEquipo } from "@/server/auth/guardas";
import { categoriaElegida, getCalendarioDeMiEdicion, getCategoriasDeMiEdicion, getMiEquipo } from "@/server/queries/equipo";

export const metadata: Metadata = { title: "Calendario" };

export default async function CalendarioEquipo({ searchParams }: PageProps<"/equipo/calendario">) {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);
  if (!mi) return <Vacio>Tu usuario todavía no tiene un equipo asignado.</Vacio>;
  const [categorias, sp] = await Promise.all([getCategoriasDeMiEdicion(mi), searchParams]);
  const actual = categoriaElegida(sp.categoria, categorias, mi.categoriaId);
  const partidos = await getCalendarioDeMiEdicion(mi, actual);
  const porJornada = Map.groupBy(partidos, (p) => p.jornada);
  return (
    <>
      <Titulo sub="Cancha, hora, estado y marcador de cada partido.">Calendario</Titulo>
      <SelectorCategoria ruta="/equipo/calendario" categorias={categorias} actual={actual} suya={mi.categoriaId} />
      <AgendaEquipo edicionId={mi.edicionId} categoriaId={actual} equipoId={mi.id} />
      {partidos.length === 0 && <Vacio>Todavía no hay partidos programados en esta categoría.</Vacio>}
      {[...porJornada].map(([jornada, lista]) => (
        <section key={jornada} className="mb-6">
          <h2 className="mb-3 text-lg font-extrabold text-marino">Jornada {jornada}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {lista.map((p) => <TarjetaPartidoEquipo key={p.id} p={p} miEquipoId={mi.id} />)}
          </div>
        </section>
      ))}
    </>
  );
}
