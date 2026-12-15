import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/tags";
import { db } from "../db";
import { computeStandings, cuadroDeHonor, type FilaTabla } from "../services/standings";

export type TablaCategoria = {
  categoriaId: number;
  filas: FilaTabla[];
};

/**
 * Tablas de posiciones de una edición, una por categoría, recalculadas desde
 * cero con los partidos. Equipos aprobados y retirados (marcados). Con la
 * edición FINALIZADA también devuelve el cuadro de honor por categoría.
 */
export async function getTablasEdicion(edicionId: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.tabla(edicionId), TAGS.edicion(edicionId));

  const [edicion, equipos, partidos] = await Promise.all([
    db.edicion.findUnique({ where: { id: edicionId }, select: { situacion: true } }),
    db.equipo.findMany({
      where: { edicionId, situacion: { in: ["APROBADO", "RETIRADO"] } },
      orderBy: { id: "asc" },
      select: {
        id: true,
        sufijo: true,
        categoriaId: true,
        posicionFinal: true,
        situacion: true,
        empresa: { select: { nombre: true, marca: true } },
      },
    }),
    db.partido.findMany({
      where: { edicionId },
      select: {
        categoriaId: true,
        localId: true,
        visitanteId: true,
        situacion: true,
        ganadorId: true,
        esFinal: true,
        sets: { select: { juegosLocal: true, juegosVisitante: true } },
      },
    }),
  ]);

  const porCategoria = new Map<number, typeof equipos>();
  for (const e of equipos) porCategoria.set(e.categoriaId, [...(porCategoria.get(e.categoriaId) ?? []), e]);

  const tablas = [...porCategoria].map(([categoriaId, eqs]) => {
    const equiposTabla = eqs.map((e) => ({
      id: e.id,
      nombre: `${e.empresa.marca || e.empresa.nombre}${e.sufijo ? ` ${e.sufijo}` : ""}`,
      retirado: e.situacion === "RETIRADO",
      posicionFinal: e.posicionFinal,
    }));
    const delGrupo = partidos.filter((p) => p.categoriaId === categoriaId);
    return {
      categoriaId,
      filas: computeStandings(equiposTabla, delGrupo),
      honor:
        edicion?.situacion === "FINALIZADA" ? cuadroDeHonor(equiposTabla, delGrupo) : null,
    };
  });

  return tablas;
}
