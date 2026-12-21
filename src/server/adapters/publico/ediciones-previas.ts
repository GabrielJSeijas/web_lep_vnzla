import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { EDICIONES_ANTERIORES } from "@/lib/constantes";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";

export type EdicionPrevia = {
  clave: string;
  titulo: string;
  estadoSlug: string;
  /** Fecha ya redactada; null si no se conoce. */
  fechas: string | null;
  /** TODO(back): S7, ganador por edición (y por categoría). Hoy no hay dónde guardarlo. */
  ganador: string | null;
};

/**
 * Ediciones ya jugadas: toda edición FINALIZADA sale aquí y no como abierta.
 * Mientras no haya ninguna cargada se usan las dos conocidas, sin fechas ni ganadores (D-5).
 * TODO(back): S7, cargar las 3 ediciones jugadas como finalizadas con su ganador — ver "Recomendaciones de Backend" en el reporte
 */
export async function edicionesPrevias(): Promise<EdicionPrevia[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.ediciones, TAGS.portada);
  const filas = await db.edicion.findMany({
    where: { situacion: "FINALIZADA" },
    orderBy: { fechaInicio: "desc" },
    select: { id: true, ciudad: true, numero: true, fechaInicio: true, estado: { select: { slug: true } } },
  });
  const fecha = (d: Date) => new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  const cargadas: EdicionPrevia[] = filas.map((e) => ({
    clave: `edicion-${e.id}`,
    titulo: `${e.numero}.ª edición en ${e.ciudad}`,
    estadoSlug: e.estado.slug,
    fechas: fecha(e.fechaInicio),
    ganador: null,
  }));
  // Las dos de Caracas ya conocidas se muestran mientras Caracas no tenga ediciones finalizadas cargadas.
  const conocidas: EdicionPrevia[] = cargadas.some((e) => e.estadoSlug === "caracas")
    ? []
    : EDICIONES_ANTERIORES.map((e, i) => ({ clave: `anterior-${i}`, titulo: e.titulo, estadoSlug: "caracas", fechas: null, ganador: null }));
  return [...cargadas, ...conocidas];
}
