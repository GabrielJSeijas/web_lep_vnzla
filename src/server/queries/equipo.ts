import "server-only";
import { nombreEquipo } from "@/lib/formato";
import { db } from "../db";
import { calcularTablas, type TablaCategoria } from "./tablas";

/**
 * Consultas del área de equipo. Reglas:
 *  - El equipo sale SIEMPRE de la sesión (Equipo.usuarioId), nunca de la URL.
 *  - Solo se leen datos de la edición en la que el equipo está inscrito.
 *  - Nunca se piden cédula, correo, WhatsApp ni contacto.
 *  - Sin caché compartida: cada llamada va a la base.
 */
const equipoSelect = {
  id: true,
  sufijo: true,
  situacion: true,
  categoriaId: true,
  edicionId: true,
  posicionFinal: true,
  empresa: { select: { nombre: true, marca: true } },
  categoria: { select: { id: true, nombre: true } },
  edicion: { select: { id: true, ciudad: true, numero: true, situacion: true, estado: { select: { nombre: true } } } },
} as const;

export async function getMiEquipo(usuarioId: number) {
  const e = await db.equipo.findUnique({ where: { usuarioId }, select: equipoSelect });
  if (!e) return null;
  return { ...e, nombre: nombreEquipo(e) };
}
export type MiEquipo = NonNullable<Awaited<ReturnType<typeof getMiEquipo>>>;

/** Nómina del propio equipo: solo nombres y estado (sin documento de identidad). */
export async function getMiNomina(equipoId: number) {
  return db.jugador.findMany({
    where: { equipoId },
    orderBy: { id: "asc" },
    select: { id: true, nombre: true, estado: true, notaRechazo: true },
  });
}

/** Categorías con equipos en la edición del equipo (la suya primero). */
export async function getCategoriasDeMiEdicion(mi: MiEquipo) {
  const filas = await db.equipo.findMany({
    where: { edicionId: mi.edicionId, situacion: { in: ["APROBADO", "RETIRADO"] } },
    distinct: ["categoriaId"],
    select: { categoria: { select: { id: true, nombre: true, orden: true } } },
  });
  return filas.map((f) => f.categoria).sort((a, b) => a.orden - b.orden);
}

export async function getTablasDeMiEdicion(mi: MiEquipo): Promise<TablaCategoria[]> {
  return calcularTablas(mi.edicionId);
}

const partidoSelect = {
  id: true,
  categoriaId: true,
  jornada: true,
  fecha: true,
  hora: true,
  cancha: true,
  situacion: true,
  esFinal: true,
  ganadorId: true,
  localId: true,
  visitanteId: true,
  local: { select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
  visitante: { select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
  sets: { orderBy: { numero: "asc" }, select: { numero: true, juegosLocal: true, juegosVisitante: true } },
} as const;

/** Calendario de la edición del equipo (todas las categorías), ordenado por jornada y hora. */
export async function getCalendarioDeMiEdicion(mi: MiEquipo, categoriaId?: number) {
  const partidos = await db.partido.findMany({
    where: {
      edicionId: mi.edicionId,
      esVigente: true,
      estadoLlave: "OFICIAL",
      ...(categoriaId ? { categoriaId } : {}),
    },
    orderBy: [{ jornada: "asc" }, { fecha: "asc" }, { hora: "asc" }, { id: "asc" }],
    select: partidoSelect,
  });
  return partidos.map((p) => ({
    ...p,
    nombreLocal: p.local ? nombreEquipo(p.local) : "Por definir",
    nombreVisitante: p.visitante ? nombreEquipo(p.visitante) : "Por definir",
  }));
}
export type PartidoEquipo = Awaited<ReturnType<typeof getCalendarioDeMiEdicion>>[number];

/** Posición actual del equipo dentro de su categoría (1 = primero), o null. */
export function posicionDe(tablas: TablaCategoria[], mi: MiEquipo) {
  const filas = tablas.find((t) => t.categoriaId === mi.categoriaId)?.filas ?? [];
  const i = filas.findIndex((f) => f.equipoId === mi.id);
  return i >= 0 ? { lugar: i + 1, de: filas.length, fila: filas[i] } : null;
}

/** Interpreta el filtro ?categoria=: solo vale una categoría que exista en la edición del equipo. */
export function categoriaElegida(valor: string | string[] | undefined, permitidas: { id: number }[], porDefecto: number) {
  const n = Number(Array.isArray(valor) ? valor[0] : valor);
  return permitidas.some((c) => c.id === n) ? n : porDefecto;
}
