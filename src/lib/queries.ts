// Consultas públicas. Regla: `select` explícito siempre; nunca salen datos
// privados de jugadores, empresas ni preinscripciones.
//
// TODO caché: cambiar `await connection()` (dinámico en cada visita) por
// 'use cache' + cacheTag en cada función, y revalidateTag desde el panel.
import type { NivelPatrocinio, Prisma } from "@prisma/client";
import { connection } from "next/server";
import manifiesto from "../../public/logos/empresas/manifest.json";
import { TEMPORADA } from "./constantes";
import { db } from "./db";

const selectEdicion = {
  id: true,
  ciudad: true,
  numero: true,
  fechaInicio: true,
  fechaFin: true,
  cierreInscripciones: true,
  situacion: true,
  formato: true,
  precioJugador: true,
  minimoEquipo: true,
  minimoJugadores: true,
  partidosGarantizados: true,
  partidosFinal: true,
  cupoEquipos: true,
  sede: { select: { nombre: true, slug: true, direccion: true } },
} satisfies Prisma.EdicionSelect;

type FilaEdicion = Prisma.EdicionGetPayload<{ select: typeof selectEdicion }>;

/** Decimal → number, para poder pasar la edición a componentes cliente. */
function plana<T extends FilaEdicion>(e: T) {
  return {
    ...e,
    precioJugador: e.precioJugador.toNumber(),
    minimoEquipo: e.minimoEquipo.toNumber(),
  };
}

export type EdicionPublica = ReturnType<typeof plana<FilaEdicion>>;

// Logos cuyo nombre está sin confirmar: no se escribe el nombre en pantalla.
const sinConfirmar = new Set(
  manifiesto
    .filter((m) => m.nombre.includes("(verificar"))
    .map((m) => m.archivo),
);

export type Logo = {
  id: number;
  nombre: string;
  logoUrl: string | null;
  confirmado: boolean;
};

function logo(
  id: number,
  empresa: { nombre: string; marca: string | null },
  logoUrl: string | null,
): Logo {
  return {
    id,
    nombre: empresa.marca || empresa.nombre,
    logoUrl,
    confirmado: !(logoUrl && sinConfirmar.has(logoUrl)),
  };
}

export async function getEstadosConEdiciones() {
  await connection();
  const estados = await db.estado.findMany({
    where: { tieneParada2027: true },
    select: {
      id: true,
      nombre: true,
      slug: true,
      fotoUrl: true,
      ediciones: {
        where: { temporada: TEMPORADA },
        orderBy: { fechaInicio: "asc" },
        select: selectEdicion,
      },
    },
  });
  // Orden del calendario: por la primera parada de cada estado.
  return estados
    .map((e) => ({ ...e, ediciones: e.ediciones.map(plana) }))
    .sort(
      (a, b) =>
        (a.ediciones[0]?.fechaInicio.getTime() ?? Infinity) -
        (b.ediciones[0]?.fechaInicio.getTime() ?? Infinity),
    );
}

export async function getEstadoBySlug(slug: string) {
  await connection();
  const estado = await db.estado.findUnique({
    where: { slug },
    select: {
      id: true,
      nombre: true,
      slug: true,
      fotoUrl: true,
      ediciones: {
        where: { temporada: TEMPORADA },
        orderBy: { fechaInicio: "asc" },
        select: {
          ...selectEdicion,
          categorias: {
            orderBy: { categoria: { orden: "asc" } },
            select: {
              categoria: { select: { id: true, nombre: true, codigo: true } },
            },
          },
          equipos: {
            where: { situacion: "APROBADO" },
            orderBy: { id: "asc" },
            select: {
              id: true,
              sufijo: true,
              categoriaId: true,
              empresa: {
                select: { id: true, nombre: true, marca: true, logoUrl: true },
              },
            },
          },
        },
      },
    },
  });
  if (!estado) return null;

  const paradas = await db.edicion.findMany({
    where: { temporada: TEMPORADA },
    orderBy: { fechaInicio: "asc" },
    select: { id: true },
  });

  return {
    ...estado,
    totalParadas: paradas.length,
    ediciones: estado.ediciones.map((e) => ({
      ...plana(e),
      orden: paradas.findIndex((p) => p.id === e.id) + 1,
      categorias: e.categorias.map((c) => c.categoria),
      equipos: e.equipos,
      empresas: [
        ...new Map(
          e.equipos.map((q) => [
            q.empresa.id,
            logo(q.empresa.id, q.empresa, q.empresa.logoUrl),
          ]),
        ).values(),
      ],
    })),
  };
}

/** Siguiente parada del calendario que todavía no ha terminado, tras `despuesDe`. */
export async function getSiguienteParada(despuesDe: Date) {
  await connection();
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
  await connection();
  const e = await db.edicion.findFirst({
    where: { situacion: "INSCRIPCIONES_ABIERTAS" },
    orderBy: { fechaInicio: "asc" },
    select: {
      ...selectEdicion,
      estado: { select: { nombre: true, slug: true } },
    },
  });
  return e && plana(e);
}

/** Paradas en las que todavía se puede preinscribir. */
export async function getEdicionesInscribibles() {
  await connection();
  const filas = await db.edicion.findMany({
    where: {
      temporada: TEMPORADA,
      situacion: { in: ["INSCRIPCIONES_ABIERTAS", "PROXIMAMENTE"] },
    },
    orderBy: { fechaInicio: "asc" },
    select: {
      ...selectEdicion,
      estado: { select: { nombre: true, slug: true } },
    },
  });
  return filas.map(plana);
}

export async function getCategorias() {
  await connection();
  return db.categoria.findMany({
    orderBy: { orden: "asc" },
    select: { id: true, nombre: true, codigo: true },
  });
}

export async function getCifras() {
  await connection();
  return db.cifra.findMany({
    orderBy: { orden: "asc" },
    select: { id: true, valor: true, etiqueta: true },
  });
}

export async function getEmpresasCarrusel() {
  await connection();
  const empresas = await db.empresa.findMany({
    where: { mostrarEnCarrusel: true },
    orderBy: [{ ordenCarrusel: "asc" }, { nombre: "asc" }],
    select: { id: true, nombre: true, marca: true, logoUrl: true },
  });
  return empresas.map((e) => logo(e.id, e, e.logoUrl));
}

export async function getPatrocinantes(
  nivel?: NivelPatrocinio,
  estadoId?: number,
  edicionId?: number,
) {
  await connection();
  const filas = await db.patrocinante.findMany({
    where: {
      nivel,
      ediciones: estadoId
        ? { some: { edicionId, edicion: { estadoId, temporada: TEMPORADA } } }
        : undefined,
    },
    orderBy: [{ nivel: "asc" }, { orden: "asc" }],
    select: {
      id: true,
      logoUrl: true,
      empresa: { select: { nombre: true, marca: true, logoUrl: true } },
    },
  });
  return filas.map((p) =>
    logo(p.id, p.empresa, p.logoUrl ?? p.empresa.logoUrl),
  );
}

export async function hayPartidosJugados() {
  await connection();
  const partido = await db.partido.findFirst({
    where: { situacion: { in: ["JUGADO", "WO"] } },
    select: { id: true },
  });
  return partido !== null;
}

const selectEquipoPartido = {
  id: true,
  sufijo: true,
  empresa: { select: { nombre: true, marca: true } },
} satisfies Prisma.EquipoSelect;

const selectPartido = {
  id: true,
  fecha: true,
  hora: true,
  cancha: true,
  situacion: true,
  ganadorId: true,
  categoria: { select: { nombre: true } },
  local: { select: selectEquipoPartido },
  visitante: { select: selectEquipoPartido },
  sets: {
    orderBy: { numero: "asc" },
    select: { juegosLocal: true, juegosVisitante: true },
  },
} satisfies Prisma.PartidoSelect;

export type PartidoPublico = Prisma.PartidoGetPayload<{
  select: typeof selectPartido;
}>;

export async function getUltimosResultados(cuantos = 3) {
  await connection();
  return db.partido.findMany({
    where: { situacion: { in: ["JUGADO", "WO"] } },
    orderBy: [{ fecha: "desc" }, { actualizadoEn: "desc" }],
    take: cuantos,
    select: selectPartido,
  });
}

/** Partidos ya jugados o anulados de una parada. */
export async function getPartidosDeEdicion(edicionId: number) {
  await connection();
  return db.partido.findMany({
    where: { edicionId, situacion: { in: ["JUGADO", "WO", "ANULADO"] } },
    orderBy: [{ fecha: "desc" }, { hora: "desc" }],
    select: selectPartido,
  });
}

/** Publicaciones aprobadas y vigentes. Aquí el contacto es público: su dueño lo aceptó. */
export async function getBolsaPorEstado(estadoId: number) {
  await connection();
  return db.publicacionBolsa.findMany({
    where: {
      estadoId,
      aprobada: true,
      aceptaPublicar: true,
      caducaEn: { gt: new Date() },
    },
    orderBy: { creadaEn: "desc" },
    select: {
      id: true,
      tipo: true,
      nombre: true,
      ciudad: true,
      posicion: true,
      nota: true,
      contacto: true,
      categoria: { select: { nombre: true } },
    },
  });
}

export async function getSede(estadoSlug: string, sedeSlug: string) {
  await connection();
  return db.sede.findFirst({
    where: { slug: sedeSlug, estado: { slug: estadoSlug } },
    select: {
      nombre: true,
      ciudad: true,
      direccion: true,
      canchas: true,
      estacionamiento: true,
      estado: { select: { nombre: true, slug: true } },
    },
  });
}
