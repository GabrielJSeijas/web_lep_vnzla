import "server-only";
import { nombreEquipo } from "@/lib/formato";
import { inicialesDe, tableroVacio } from "@/lib/jornadas/reglas";
import type { EquipoLogo, TableroJornadas } from "@/lib/jornadas/tipos";
import { db } from "../../db";

/**
 * Adaptador de «Jornadas». El servidor aún no guarda la programación manual:
 * mientras tanto el borrador vive en memoria (solo fuera de producción) y se pierde al reiniciar.
 * TODO(back): guardar el tablero en la base (jornadas, bloques, huecos y excepciones con motivo),
 * validar en servidor las mismas reglas de `@/lib/jornadas/reglas` y registrar en Auditoria.
 */

const g = globalThis as unknown as { __jornadas?: Map<number, TableroJornadas> };
const almacen = () => (g.__jornadas ??= new Map());

/** En producción no hay dónde guardar todavía: la pantalla lo avisa en vez de aparentar que guarda. */
export const jornadasDisponibles = () => process.env.NODE_ENV !== "production";

async function equiposAprobados(edicionId: number): Promise<EquipoLogo[]> {
  const filas = await db.equipo.findMany({
    where: { edicionId, situacion: "APROBADO" },
    orderBy: [{ empresa: { nombre: "asc" } }, { sufijo: "asc" }],
    include: { empresa: { select: { nombre: true, marca: true, logoUrl: true } } },
  });
  return filas.map((f) => {
    const nombre = nombreEquipo(f);
    return { id: String(f.id), nombre, logoUrl: f.empresa.logoUrl, iniciales: inicialesDe(nombre) };
  });
}

export async function obtenerTableroJornadas(edicionId: number): Promise<TableroJornadas | null> {
  if (!jornadasDisponibles()) return null;
  const ed = await db.edicion.findUnique({ where: { id: edicionId }, select: { formato: true, sede: { select: { canchas: true } } } });
  if (!ed) return null;
  const equipos = await equiposAprobados(edicionId);
  const guardado = almacen().get(edicionId);
  if (guardado) return { ...guardado, equipos }; // la lista de equipos siempre es la vigente
  return tableroVacio({
    edicionId: String(edicionId),
    formato: ed.formato === "CARACAS" ? "CARACAS" : "REGIONES",
    equipos,
    canchas: ed.sede?.canchas ?? 5, // La Marina: 5 canchas
  });
}

export async function guardarBorradorJornadas(edicionId: number, tablero: TableroJornadas): Promise<void> {
  if (!jornadasDisponibles()) throw new Error("Jornadas aún no está disponible.");
  const actual = almacen().get(edicionId);
  if (actual?.estado === "PUBLICADAS") throw new Error("Las jornadas ya están publicadas.");
  almacen().set(edicionId, { ...tablero, edicionId: String(edicionId), estado: "BORRADOR", publicadoEn: null });
}

export async function publicarJornadas(edicionId: number): Promise<void> {
  if (!jornadasDisponibles()) throw new Error("Jornadas aún no está disponible.");
  const t = almacen().get(edicionId);
  if (!t) throw new Error("Guarda el borrador antes de publicar.");
  almacen().set(edicionId, { ...t, estado: "PUBLICADAS", publicadoEn: new Date().toISOString() });
}

/** La grilla que ve Torneo. null si todavía no se publicó. */
export async function obtenerGrillaPublicada(edicionId: number): Promise<TableroJornadas | null> {
  const t = almacen().get(edicionId);
  return t?.estado === "PUBLICADAS" ? t : null;
}
