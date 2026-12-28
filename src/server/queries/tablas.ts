import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TEMPORADA } from "@/lib/constantes";
import { TAGS } from "@/lib/tags";
import { db } from "../db";
import { computeStandings, cuadroDeHonor, type FilaTabla } from "../services/standings";

export type TablaCategoria = {
  categoriaId: number;
  filas: FilaTabla[];
  honor: { campeon: string | null; segundo: string | null; tercero: string | null } | null;
};

/**
 * Tablas de posiciones de una edición, una por categoría, recalculadas desde
 * cero con los partidos. Equipos aprobados y retirados (marcados). Con la
 * edición FINALIZADA también devuelve el cuadro de honor por categoría.
 * SIN caché: la usan el área de equipos y la versión cacheada de abajo.
 */
export async function calcularTablas(edicionId: number): Promise<TablaCategoria[]> {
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
      where: { edicionId, esVigente: true, estadoLlave: "OFICIAL" },
      select: {
        categoriaId: true,
        serieId: true,
        jornada: true,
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

  return [...porCategoria].map(([categoriaId, eqs]) => {
    const equiposTabla = eqs.map((e) => ({
      id: e.id,
      nombre: `${e.empresa.marca || e.empresa.nombre}${e.sufijo ? ` ${e.sufijo}` : ""}`,
      retirado: e.situacion === "RETIRADO",
      posicionFinal: e.posicionFinal,
    }));
    const delGrupo = partidos
      .filter((p): p is typeof p & { localId: number; visitanteId: number } =>
        p.categoriaId === categoriaId && p.localId !== null && p.visitanteId !== null,
      )
      .map((p) => ({ ...p, serieId: p.serieId ?? undefined }));
    return {
      categoriaId,
      filas: computeStandings(equiposTabla, delGrupo),
      honor: edicion?.situacion === "FINALIZADA" ? cuadroDeHonor(equiposTabla, delGrupo) : null,
    };
  });
}

/** Versión pública con caché. Solo se llama cuando los resultados son públicos. */
export async function getTablasEdicion(edicionId: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.tabla(edicionId), TAGS.edicion(edicionId));
  return calcularTablas(edicionId);
}

/**
 * Cuadro de Honor de las ediciones finalizadas (etapa Post-LEP). Solo nombres
 * de equipos: campeón, segundo y tercero por categoría. Es público.
 */
export async function getCuadrosDeHonor() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.partidos, TAGS.ediciones, TAGS.portada);
  const [ediciones, categorias] = await Promise.all([
    db.edicion.findMany({
      where: { temporada: TEMPORADA, situacion: "FINALIZADA" },
      orderBy: { fechaInicio: "asc" },
      select: { id: true, ciudad: true, estado: { select: { nombre: true } } },
    }),
    db.categoria.findMany({ select: { id: true, nombre: true, orden: true }, orderBy: { orden: "asc" } }),
  ]);
  const cuadros = [];
  for (const e of ediciones) {
    const tablas = await calcularTablas(e.id);
    const filas = categorias.flatMap((c) => {
      const h = tablas.find((t) => t.categoriaId === c.id)?.honor;
      return h && h.campeon ? [{ categoria: c.nombre, ...h }] : [];
    });
    if (filas.length) cuadros.push({ edicionId: e.id, ciudad: e.ciudad, estado: e.estado.nombre, categorias: filas });
  }
  return cuadros;
}
