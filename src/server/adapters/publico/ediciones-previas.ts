import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { EDICIONES_ANTERIORES } from "@/lib/constantes";
import { TAGS } from "@/lib/tags";
import { resumenCampeones, type PodioCategoria } from "@/lib/fase3/contratos";
import { db } from "../../db";
import { obtenerPodios } from "../fase3/podio";

export type EdicionPrevia = {
  clave: string;
  titulo: string;
  estadoSlug: string;
  /** Fecha ya redactada; null si no se conoce. */
  fechas: string | null;
  /** Campeones por categoría, ya redactados. TODO(back): S7, que el cierre guarde las posiciones. */
  ganador: string | null;
  /** Cuadro de honor: campeón, segundo y tercero por categoría. TODO(decisión: D-01) */
  podio: PodioCategoria[];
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
  const podios = await obtenerPodios(filas.map((e) => e.id));
  const cargadas: EdicionPrevia[] = filas.map((e) => {
    const podio = podios.get(e.id) ?? [];
    return {
      clave: `edicion-${e.id}`,
      titulo: `${e.numero}.ª edición en ${e.ciudad}`,
      estadoSlug: e.estado.slug,
      fechas: fecha(e.fechaInicio),
      ganador: resumenCampeones(podio) || null,
      podio,
    };
  });
  // Las 3 ediciones previas (1 de 2025 y 2 de 2026) se muestran mientras Caracas no tenga finalizadas cargadas en BD.
  const conocidas: EdicionPrevia[] = cargadas.some((e) => e.estadoSlug === "caracas")
    ? []
    : EDICIONES_ANTERIORES.map((e, i) => ({
        clave: `anterior-${i}`,
        titulo: e.titulo,
        estadoSlug: e.estadoSlug,
        fechas: e.fechas,
        ganador: resumenCampeones(e.podio) || null,
        podio: e.podio,
      }));
  return [...cargadas, ...conocidas];
}
