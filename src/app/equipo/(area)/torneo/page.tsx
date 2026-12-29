import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { TorneoEquipoView } from "@/components/equipo/TorneoEquipoView";
import { puedeVerTorneoEquipo } from "@/lib/equipo/preinscripcion";
import { requireEquipo } from "@/server/auth/guardas";
import {
  categoriaElegida,
  getCategoriasDeMiEdicion,
  getDetallesSeriesDeMiEdicion,
  getFixturePorEquipoDeMiEdicion,
  getGruposDeMiEdicion,
  getMiEquipo,
  getSeriesDeMiEdicion,
} from "@/server/queries/equipo";
import { getLlavesEliminatorias } from "@/server/queries/eliminatorias";

export const metadata: Metadata = { title: "Torneo" };

function EsqueletoTorneo() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando Torneo">
      <div className="flex gap-2">
        <div className="h-11 w-28 animate-pulse rounded-lg bg-white" />
        <div className="h-11 w-28 animate-pulse rounded-lg bg-white" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-white" />
    </div>
  );
}

export default function TorneoEquipo({ searchParams }: PageProps<"/equipo/torneo">) {
  return (
    <Suspense fallback={<EsqueletoTorneo />}>
      <TorneoEquipoContenido searchParams={searchParams} />
    </Suspense>
  );
}

async function TorneoEquipoContenido({
  searchParams,
}: {
  searchParams: PageProps<"/equipo/torneo">["searchParams"];
}) {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);
  if (!mi) return null; // el marco ya muestra el estado vacío
  if (!puedeVerTorneoEquipo(mi.situacion, mi.edicion.situacion)) redirect("/equipo");
  const [sp, categorias, series, grupos, detalles, eliminatorias] = await Promise.all([
    searchParams,
    getCategoriasDeMiEdicion(mi),
    getSeriesDeMiEdicion(mi),
    getGruposDeMiEdicion(mi),
    getDetallesSeriesDeMiEdicion(mi),
    getLlavesEliminatorias(mi.edicionId),
  ]);
  const fixture = await getFixturePorEquipoDeMiEdicion(mi);
  const vista =
    sp.vista === "grupos"
      ? "grupos"
      : sp.vista === "eliminatorias"
        ? "eliminatorias"
        : "jornadas";
  return (
    <TorneoEquipoView
      miEquipoId={mi.id}
      miCategoriaId={mi.categoriaId}
      formato={mi.edicion.formato}
      publicado={mi.edicion.estadoJornadas === "PUBLICADAS"}
      vista={vista}
      categoriaGrupos={categoriaElegida(sp.cat, categorias, mi.categoriaId)}
      categorias={categorias.map((c) => ({ id: c.id, nombre: c.nombre }))}
      series={series}
      grupos={grupos}
      detalles={detalles}
      fixture={fixture}
      eliminatorias={eliminatorias}
    />
  );
}
