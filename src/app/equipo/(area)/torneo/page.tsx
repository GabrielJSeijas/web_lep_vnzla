import type { Metadata } from "next";
import { TorneoEquipoView } from "@/components/equipo/TorneoEquipoView";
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

export const metadata: Metadata = { title: "Torneo" };

export default async function TorneoEquipo({ searchParams }: PageProps<"/equipo/torneo">) {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);
  if (!mi) return null; // el marco ya muestra el estado vacío
  const [sp, categorias, series, grupos, detalles] = await Promise.all([
    searchParams,
    getCategoriasDeMiEdicion(mi),
    getSeriesDeMiEdicion(mi),
    getGruposDeMiEdicion(mi),
    getDetallesSeriesDeMiEdicion(mi),
  ]);
  const fixture = await getFixturePorEquipoDeMiEdicion(mi);
  const vista = sp.vista === "grupos" ? "grupos" : "jornadas";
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
    />
  );
}
