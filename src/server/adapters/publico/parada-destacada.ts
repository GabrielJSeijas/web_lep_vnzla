import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TEMPORADA } from "@/lib/constantes";
import { elegirParadaDestacada } from "@/lib/parada-destacada";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";

/**
 * Parada que se destaca en el home. Hoy la regla es provisional (ver
 * `elegirParadaDestacada`): al cerrar una parada pasa sola a la siguiente.
 * TODO(back): la regla definitiva de cambio entre paradas es de Stefano (S6) — ver "Recomendaciones de Backend" en el reporte
 */
export async function obtenerParadaDestacada() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.ediciones, TAGS.portada);
  const filas = await db.edicion.findMany({
    where: { temporada: TEMPORADA, situacion: { not: "FINALIZADA" } },
    select: {
      id: true, ciudad: true, numero: true, fechaInicio: true, fechaFin: true, situacion: true, formato: true,
      estado: { select: { nombre: true, slug: true } },
      sede: { select: { nombre: true, slug: true } },
    },
  });
  return elegirParadaDestacada(filas);
}
