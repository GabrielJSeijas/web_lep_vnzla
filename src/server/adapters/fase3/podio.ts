import "server-only";
import { armarPodio, type PodioCategoria } from "@/lib/fase3/contratos";
import { nombreEquipo } from "@/lib/formato";
import { db } from "../../db";

/**
 * Podio por categoría de una edición, a partir de `Equipo.posicionFinal` (1, 2 o 3).
 * TODO(back): que el cierre calcule y guarde las posiciones solas; hoy se marcan a mano en Equipos.
 */
export async function obtenerPodios(edicionIds: number[]): Promise<Map<number, PodioCategoria[]>> {
  if (edicionIds.length === 0) return new Map();
  const filas = await db.equipo.findMany({
    where: { edicionId: { in: edicionIds }, posicionFinal: { in: [1, 2, 3, 4] } },
    select: {
      edicionId: true,
      sufijo: true,
      posicionFinal: true,
      empresa: { select: { nombre: true, marca: true, logoUrl: true } },
      categoria: { select: { nombre: true } },
    },
  });
  const porEdicion = new Map<
    number,
    { categoria: string; puesto: number; equipo: string; logoUrl?: string | null }[]
  >();
  for (const f of filas) {
    const lista = porEdicion.get(f.edicionId) ?? [];
    lista.push({
      categoria: f.categoria.nombre,
      puesto: f.posicionFinal ?? 0,
      equipo: nombreEquipo(f),
      logoUrl: f.empresa.logoUrl,
    });
    porEdicion.set(f.edicionId, lista);
  }
  return new Map([...porEdicion].map(([id, l]) => [id, armarPodio(l)]));
}
