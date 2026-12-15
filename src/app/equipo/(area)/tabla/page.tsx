import type { Metadata } from "next";
import { Titulo } from "@/components/admin/ui";
import { SelectorCategoria, TablaPosiciones, Vacio } from "@/components/equipo/Piezas";
import { requireEquipo } from "@/server/auth/guardas";
import { categoriaElegida, getCategoriasDeMiEdicion, getMiEquipo, getTablasDeMiEdicion } from "@/server/queries/equipo";

export const metadata: Metadata = { title: "Tabla de posiciones" };

export default async function TablaEquipo({ searchParams }: PageProps<"/equipo/tabla">) {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);
  if (!mi) return <Vacio>Tu usuario todavía no tiene un equipo asignado.</Vacio>;
  const [categorias, tablas, sp] = await Promise.all([getCategoriasDeMiEdicion(mi), getTablasDeMiEdicion(mi), searchParams]);
  const actual = categoriaElegida(sp.categoria, categorias, mi.categoriaId);
  const filas = tablas.find((t) => t.categoriaId === actual)?.filas ?? [];
  return (
    <>
      <Titulo sub={`${mi.edicion.ciudad}, ${mi.edicion.estado.nombre}`}>Tabla de posiciones</Titulo>
      <SelectorCategoria ruta="/equipo/tabla" categorias={categorias} actual={actual} suya={mi.categoriaId} />
      {filas.length ? <TablaPosiciones filas={filas} miEquipoId={mi.id} /> : <Vacio>Todavía no hay equipos en esta categoría.</Vacio>}
    </>
  );
}
