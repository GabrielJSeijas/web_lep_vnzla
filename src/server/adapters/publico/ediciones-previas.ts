import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { EDICIONES_ANTERIORES } from "@/lib/constantes";
import { rangoFechas } from "@/lib/formato";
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
  /** Lugar / sede; null si no se conoce. */
  lugar: string | null;
  /** Campeones por categoría, ya redactados. */
  ganador: string | null;
  /** Cuadro de honor: campeón, subcampeón, tercer y cuarto lugar por categoría. */
  podio: PodioCategoria[];
};

/**
 * Ediciones ya jugadas: conserva siempre las 3 ediciones históricas (2025–2026)
 * y suma cada edición FINALIZADA en la BD en orden cronológico (la más reciente al final).
 */
export async function edicionesPrevias(): Promise<EdicionPrevia[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.ediciones, TAGS.portada);
  const filas = await db.edicion.findMany({
    where: { situacion: "FINALIZADA" },
    orderBy: { fechaInicio: "asc" },
    select: {
      id: true,
      ciudad: true,
      numero: true,
      fechaInicio: true,
      fechaFin: true,
      estado: { select: { slug: true } },
      sede: { select: { nombre: true } },
    },
  });
  const podios = await obtenerPodios(filas.map((e) => e.id));
  const cargadas: EdicionPrevia[] = filas.map((e) => {
    const podio = podios.get(e.id) ?? [];
    const anio = e.fechaFin.getUTCFullYear();
    return {
      clave: `edicion-${e.id}`,
      titulo: `${e.numero}.ª edición · ${e.ciudad} · ${anio}`,
      estadoSlug: e.estado.slug,
      fechas: `${rangoFechas(e.fechaInicio, e.fechaFin)} de ${anio}`,
      lugar: e.sede?.nombre ?? null,
      ganador: resumenCampeones(podio) || null,
      podio,
    };
  });
  // Se conservan las 3 ediciones históricas aunque Caracas 4.ª (2027) pase a FINALIZADA;
  // solo se evita duplicar si en el futuro se cargan en BD Caracas 1.ª, 2.ª o 3.ª.
  const numerosCaracasBD = new Set(
    filas.filter((e) => e.estado.slug === "caracas").map((e) => e.numero),
  );
  const conocidas: EdicionPrevia[] = EDICIONES_ANTERIORES.flatMap((e, i) => {
    const numeroHistorico = i + 1;
    if (e.estadoSlug === "caracas" && numerosCaracasBD.has(numeroHistorico)) return [];
    return [
      {
        clave: `anterior-${i}`,
        titulo: e.titulo,
        estadoSlug: e.estadoSlug,
        fechas: e.fechas,
        lugar: e.lugar,
        ganador: resumenCampeones(e.podio) || null,
        podio: e.podio,
      },
    ];
  });
  return [...conocidas, ...cargadas];
}
