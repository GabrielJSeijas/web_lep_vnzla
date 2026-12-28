import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/tags";
import { db } from "../db";
import { selectPartido } from "./compartido";

export type { PartidoPublico } from "./compartido";

export async function hayPartidosJugados() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.partidos, TAGS.portada);
  const partido = await db.partido.findFirst({
    where: { esVigente: true, estadoLlave: "OFICIAL", situacion: { in: ["JUGADO", "WO"] } },
    select: { id: true },
  });
  return partido !== null;
}

export async function getUltimosResultados(cuantos = 3) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.partidos, TAGS.portada);
  return db.partido.findMany({
    where: { esVigente: true, estadoLlave: "OFICIAL", situacion: { in: ["JUGADO", "WO"] } },
    orderBy: [{ fecha: "desc" }, { actualizadoEn: "desc" }],
    take: cuantos,
    select: selectPartido,
  });
}

/** Partidos ya jugados o anulados de una parada. */
export async function getPartidosDeEdicion(edicionId: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.partidos, TAGS.edicion(edicionId));
  return db.partido.findMany({
    where: { edicionId, esVigente: true, estadoLlave: "OFICIAL", situacion: { in: ["JUGADO", "WO", "ANULADO"] } },
    orderBy: [{ fecha: "desc" }, { hora: "desc" }],
    select: selectPartido,
  });
}

/**
 * Cartelera: partidos programados de una parada, desde `desde` en adelante.
 * `desde` llega como texto AAAA-MM-DD (la fecha de hoy en Venezuela), así la
 * caché se parte por día sin leer la hora dentro de la función.
 */
export async function getCartelera(edicionId: number, desde: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.partidos, TAGS.edicion(edicionId));
  return db.partido.findMany({
    where: {
      edicionId,
      esVigente: true,
      estadoLlave: "OFICIAL",
      situacion: "PROGRAMADO",
      fecha: { gte: new Date(`${desde}T00:00:00.000Z`) },
    },
    orderBy: [{ fecha: "asc" }, { hora: "asc" }],
    select: selectPartido,
  });
}

/** Próximos partidos de toda la liga, desde `desde` (AAAA-MM-DD, hoy en Venezuela). */
export async function getProximosPartidos(desde: string, cuantos = 9) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.partidos, TAGS.portada);
  return db.partido.findMany({
    where: {
      esVigente: true,
      estadoLlave: "OFICIAL",
      situacion: "PROGRAMADO",
      fecha: { gte: new Date(`${desde}T00:00:00.000Z`) },
    },
    orderBy: [{ fecha: "asc" }, { hora: "asc" }],
    take: cuantos,
    select: selectPartido,
  });
}
