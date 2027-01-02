import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TEMPORADA } from "@/lib/constantes";
import { TAGS } from "@/lib/tags";
import { db } from "../db";
import { logo, plana, selectEdicion } from "./compartido";

export type { EdicionPublica } from "./compartido";

export async function getEstadosConEdiciones() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.ediciones, TAGS.portada);
  const estados = await db.estado.findMany({
    where: { tieneParada2027: true },
    select: {
      id: true,
      nombre: true,
      slug: true,
      fotoUrl: true,
      _count: {
        select: { ediciones: true },
      },
      ediciones: {
        where: { temporada: TEMPORADA },
        orderBy: [{ fechaInicio: "asc" }, { id: "asc" }],
        select: selectEdicion,
      },
    },
  });
  // Orden del calendario: por la primera parada de cada estado.
  return estados
    .map((e) => ({ ...e, ediciones: e.ediciones.map(plana) }))
    .filter((e) => e.ediciones.length > 0)
    .sort(
      (a, b) =>
        (a.ediciones[0]?.fechaInicio.getTime() ?? Infinity) -
        (b.ediciones[0]?.fechaInicio.getTime() ?? Infinity),
    );
}

export async function getEstadoBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.ediciones, TAGS.empresas);
  const estado = await db.estado.findUnique({
    where: { slug },
    select: {
      id: true,
      nombre: true,
      slug: true,
      fotoUrl: true,
      _count: {
        select: { ediciones: true },
      },
      ediciones: {
        where: { temporada: TEMPORADA },
        orderBy: [{ fechaInicio: "asc" }, { id: "asc" }],
        select: {
          ...selectEdicion,
          categorias: {
            orderBy: { categoria: { orden: "asc" } },
            select: { categoria: { select: { id: true, nombre: true, codigo: true } } },
          },
          equipos: {
            where: { situacion: "APROBADO" },
            orderBy: { id: "asc" },
            select: {
              id: true,
              sufijo: true,
              categoriaId: true,
              empresa: { select: { id: true, nombre: true, marca: true, logoUrl: true } },
            },
          },
        },
      },
    },
  });
  if (!estado) return null;

  const paradas = await db.edicion.findMany({
    where: { temporada: TEMPORADA },
    orderBy: [{ fechaInicio: "asc" }, { id: "asc" }],
    select: { id: true },
  });

  return {
    ...estado,
    totalEdicionesHistorico: estado._count.ediciones,
    totalParadas: paradas.length,
    ediciones: estado.ediciones.map((e) => ({
      ...plana(e),
      orden: paradas.findIndex((p) => p.id === e.id) + 1,
      categorias: e.categorias.map((c) => c.categoria),
      equipos: e.equipos,
      empresas: [
        ...new Map(
          e.equipos.map((q) => [q.empresa.id, logo(q.empresa.id, q.empresa, q.empresa.logoUrl)]),
        ).values(),
      ],
    })),
  };
}

/** Siguiente parada del calendario que todavía no ha terminado, tras `despuesDe`. */
export async function getSiguienteParada(despuesDe: Date) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.ediciones);
  return db.edicion.findFirst({
    where: {
      temporada: TEMPORADA,
      fechaInicio: { gt: despuesDe },
      situacion: { in: ["PROXIMAMENTE", "INSCRIPCIONES_ABIERTAS"] },
    },
    orderBy: { fechaInicio: "asc" },
    select: { ciudad: true, fechaInicio: true },
  });
}

export async function getProximaParada() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.ediciones, TAGS.portada);
  const e = await db.edicion.findFirst({
    where: { situacion: "INSCRIPCIONES_ABIERTAS" },
    orderBy: { fechaInicio: "asc" },
    select: { ...selectEdicion, estado: { select: { nombre: true, slug: true } } },
  });
  return e && plana(e);
}

/** Paradas en las que todavía se puede preinscribir. */
export async function getEdicionesInscribibles() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.ediciones);
  const filas = await db.edicion.findMany({
    where: {
      temporada: TEMPORADA,
      situacion: { not: "FINALIZADA" },
    },
    orderBy: { fechaInicio: "asc" },
    select: { ...selectEdicion, estado: { select: { nombre: true, slug: true } } },
  });
  return filas.map(plana);
}
