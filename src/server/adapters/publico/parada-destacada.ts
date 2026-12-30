import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TEMPORADA } from "@/lib/constantes";
import { elegirParadaDestacada, elegirParadasDestacadas } from "@/lib/parada-destacada";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";

/**
 * Parada que se destaca en el home. Hoy la regla es provisional (ver
 * `elegirParadaDestacada`): al cerrar una parada pasa sola a la siguiente.
 * TODO(back): la regla definitiva de cambio entre paradas es de Stefano (S6) — ver "Recomendaciones de Backend" en el reporte
 */
async function leerParadasVigentes() {
  const filas = await db.edicion.findMany({
    where: {
      temporada: TEMPORADA,
      situacion: { in: ["EN_JUEGO", "INSCRIPCIONES_ABIERTAS", "INSCRIPCIONES_CERRADAS"] },
    },
    select: {
      id: true, ciudad: true, numero: true, fechaInicio: true, fechaFin: true, situacion: true, formato: true,
      estado: { select: { nombre: true, slug: true } },
      sede: { select: { nombre: true, slug: true, logoUrl: true } },
    },
  });
  return filas;
}

/** La parada más próxima (compatibilidad). */
export async function obtenerParadaDestacada() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.ediciones, TAGS.portada);
  return elegirParadaDestacada(await leerParadasVigentes());
}

/** Hasta dos paradas en paralelo para el home (ver `elegirParadasDestacadas`). */
export async function obtenerParadasDestacadas() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.ediciones, TAGS.portada);
  return elegirParadasDestacadas(await leerParadasVigentes());
}
