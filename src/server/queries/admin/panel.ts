import "server-only";
import type { Prisma, SituacionPreinscripcion } from "@prisma/client";
import { hoyVE } from "@/lib/fechas";
import { db } from "../../db";

// Consultas del panel: SIN caché y CON datos privados. Solo se llaman desde
// páginas que ya pasaron por requirePanel(); nunca desde páginas públicas.

export async function resumenPanel() {
  const hoy = new Date(`${hoyVE()}T00:00:00.000Z`);
  const [preNuevas, bolsa, patro, avisos, partidosHoy] = await Promise.all([
    db.preinscripcion.count({ where: { situacion: "NUEVA" } }),
    db.publicacionBolsa.count({ where: { aprobada: false, caducaEn: { gt: new Date() } } }),
    db.solicitudPatrocinio.count({ where: { atendida: false } }),
    db.solicitudAviso.count({ where: { avisado: false } }),
    db.partido.count({ where: { fecha: hoy, situacion: { not: "ANULADO" } } }),
  ]);
  return { preNuevas, bolsa, patro, avisos, partidosHoy };
}

export const listarEstados = () =>
  db.estado.findMany({ orderBy: { nombre: "asc" }, select: { id: true, nombre: true, slug: true } });

export const listarCategorias = () =>
  db.categoria.findMany({ orderBy: { orden: "asc" }, select: { id: true, nombre: true, codigo: true } });

export const listarSedes = () =>
  db.sede.findMany({
    orderBy: [{ estado: { nombre: "asc" } }, { nombre: "asc" }],
    include: { estado: { select: { nombre: true } }, _count: { select: { ediciones: true } } },
  });

/** Siguiente número de edición disponible por estado en la temporada (para sugerirlo al crear). */
export async function siguientesNumerosEdicion(temporada: number): Promise<Record<number, number>> {
  const filas = await db.edicion.groupBy({ by: ["estadoId"], where: { temporada }, _max: { numero: true } });
  return Object.fromEntries(filas.map((f) => [f.estadoId, (f._max.numero ?? 0) + 1]));
}

export const listarEdiciones = () =>
  db.edicion.findMany({
    orderBy: [{ temporada: "desc" }, { fechaInicio: "asc" }],
    include: {
      estado: { select: { nombre: true } },
      sede: { select: { nombre: true, url: true } },
      _count: { select: { equipos: { where: { situacion: "APROBADO" } }, preinscripciones: { where: { situacion: "NUEVA" } } } },
    },
  });

export const getEdicion = (id: number) =>
  db.edicion.findUnique({ where: { id }, include: { categorias: { select: { categoria: { select: { codigo: true } } } } } });

export async function listarPreinscripciones(f: { edicionId?: number; situacion?: SituacionPreinscripcion; categoria?: string }) {
  const where: Prisma.PreinscripcionWhereInput = {
    edicionId: f.edicionId,
    situacion: f.situacion,
    categorias: f.categoria ? { has: f.categoria } : undefined,
  };
  return db.preinscripcion.findMany({
    where,
    orderBy: { creadaEn: "desc" },
    include: { edicion: { select: { ciudad: true } } },
    take: 200,
  });
}

export async function getPreinscripcion(id: number) {
  const pre = await db.preinscripcion.findUnique({
    where: { id },
    include: { edicion: { select: { id: true, ciudad: true, fechaInicio: true, fechaFin: true } } },
  });
  if (!pre) return null;
  const jugadores = Array.isArray(pre.jugadores) ? (pre.jugadores as { nombre: string; cedula: string; categoria: string; posicion: string }[]) : [];

  // Alerta: la misma cédula ya está en otro equipo de esta edición.
  const repetidas = jugadores.length
    ? await db.jugador.findMany({
        where: { cedula: { in: jugadores.map((j) => j.cedula) }, equipo: { edicionId: pre.edicionId, situacion: { not: "RETIRADO" } } },
        select: { cedula: true, equipo: { select: { sufijo: true, empresa: { select: { nombre: true, marca: true } } } } },
      })
    : [];
  const empresas = await db.empresa.findMany({ select: { id: true, nombre: true, marca: true }, orderBy: { nombre: "asc" } });
  return { pre, jugadores, repetidas, empresas };
}

export const listarEquipos = (edicionId: number, categoriaId?: number) =>
  db.equipo.findMany({
    where: { edicionId, categoriaId },
    orderBy: [{ categoriaId: "asc" }, { empresa: { nombre: "asc" } }, { sufijo: "asc" }],
    include: {
      empresa: { select: { nombre: true, marca: true } },
      categoria: { select: { nombre: true, codigo: true } },
      usuario: { select: { id: true, usuario: true, activo: true } },
      _count: { select: { jugadores: true } },
    },
  });

const incluirPartido = {
  categoria: { select: { nombre: true } },
  edicion: { select: { ciudad: true } },
  local: { select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
  visitante: { select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
  sets: { orderBy: { numero: "asc" as const } },
} satisfies Prisma.PartidoInclude;

export const partidosDeHoy = () =>
  db.partido.findMany({
    where: { fecha: new Date(`${hoyVE()}T00:00:00.000Z`), situacion: { not: "ANULADO" } },
    orderBy: [{ hora: "asc" }, { cancha: "asc" }],
    include: incluirPartido,
  });

export const listarPartidos = (edicionId: number, categoriaId?: number) =>
  db.partido.findMany({
    where: { edicionId, categoriaId },
    orderBy: [{ fecha: "asc" }, { hora: "asc" }, { cancha: "asc" }],
    include: incluirPartido,
  });

export const getPartido = (id: number) => db.partido.findUnique({ where: { id }, include: incluirPartido });

export const bolsaParaModerar = () =>
  db.publicacionBolsa.findMany({
    where: { caducaEn: { gt: new Date() } },
    orderBy: [{ aprobada: "asc" }, { creadaEn: "desc" }],
    include: { estado: { select: { nombre: true } }, categoria: { select: { nombre: true } } },
  });

/** Opciones de edición para filtros y selectores de patrocinio por parada. */
export const listarOpcionesEdiciones = () =>
  db.edicion.findMany({
    orderBy: [{ temporada: "desc" }, { fechaInicio: "asc" }],
    select: {
      id: true,
      ciudad: true,
      numero: true,
      temporada: true,
      estado: { select: { nombre: true } },
    },
  });

/** Todas las marcas (empresas) con su relación, alcance/paquetes, ediciones jugadas y carruseles. */
export async function listarMarcas() {
  const filas = await db.empresa.findMany({
    orderBy: { nombre: "asc" },
    select: {
      id: true,
      nombre: true,
      marca: true,
      sector: true,
      logoUrl: true,
      mostrarEnCarrusel: true,
      ordenCarrusel: true,
      patrocinante: {
        select: {
          id: true,
          nivel: true,
          paquete: true,
          esPatrocinante: true,
          esAliado: true,
          aliadoPorParada: true,
          paqueteAliado: true,
          logoUrl: true,
          orden: true,
          ediciones: {
            orderBy: { edicion: { fechaInicio: "asc" } },
            select: {
              edicionId: true,
              tipo: true,
              paquete: true,
              edicion: { select: { id: true, ciudad: true, numero: true, temporada: true } },
            },
          },
        },
      },
      equipos: {
        select: {
          edicion: { select: { id: true, ciudad: true, numero: true, temporada: true, fechaInicio: true } },
        },
      },
      _count: { select: { equipos: true, preinscripciones: true } },
    },
  });
  return filas.map(({ equipos, _count, ...m }) => {
    const mapa = new Map<number, { id: number; ciudad: string; numero: number; temporada: number; fechaInicio: Date }>();
    for (const eq of equipos) mapa.set(eq.edicion.id, eq.edicion);
    const edicionesJugadas = [...mapa.values()]
      .sort((a, b) => a.fechaInicio.getTime() - b.fechaInicio.getTime())
      .map(({ id, ciudad, numero, temporada }) => ({ id, ciudad, numero, temporada }));
    return {
      ...m,
      edicionesJugadas,
      equipos: _count.equipos,
      preinscripciones: _count.preinscripciones,
    };
  });
}

export const listarCifras = () => db.cifra.findMany({ orderBy: { orden: "asc" } });

export const listarSolicitudes = () =>
  Promise.all([
    db.solicitudPatrocinio.findMany({ orderBy: [{ atendida: "asc" }, { creadaEn: "desc" }], take: 200 }),
    db.solicitudAviso.findMany({
      orderBy: [{ avisado: "asc" }, { creadaEn: "desc" }],
      take: 300,
      include: { estado: { select: { nombre: true } }, edicion: { select: { ciudad: true } } },
    }),
  ]);

export const listarUsuarios = () =>
  db.usuario.findMany({
    orderBy: [{ rol: "asc" }, { usuario: "asc" }],
    select: { id: true, usuario: true, rol: true, activo: true, correo: true, creadoEn: true },
  });

export const ultimaAuditoria = () =>
  db.auditoria.findMany({ orderBy: { creadaEn: "desc" }, take: 100 });
