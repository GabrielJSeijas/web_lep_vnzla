import type { Situacion } from "./formato";

type ConFecha = { situacion: Situacion; fechaInicio: Date };

/**
 * Parada que el home destaca:
 * - La más cercana en empezar entre las que aún no han finalizado
 *   (independiente de si el administrador ya abrió inscripciones o no).
 * - Si no queda ninguna parada pendiente o en juego, devuelve null.
 */
export function elegirParadaDestacada<T extends ConFecha>(ediciones: readonly T[]): T | null {
  const activas = ediciones.filter((e) => e.situacion !== "FINALIZADA");
  if (activas.length === 0) return null;
  return [...activas].sort((a, b) => a.fechaInicio.getTime() - b.fechaInicio.getTime())[0] ?? null;
}

/**
 * Hasta dos paradas a la vez en el home: las dos que empiezan antes entre las que no han terminado,
 * cada una de un estado distinto (Caracas tiene dos ediciones y no debe ocupar los dos lugares).
 * Ejemplos: en febrero, Lechería y Caracas; terminada Lechería, Caracas y Puerto Ordaz. Una puede
 * estar «En juego» y la otra en inscripciones. `estado.slug` ausente cuenta como estados distintos.
 */
export function elegirParadasDestacadas<T extends ConFecha & { estado?: { slug: string } }>(
  ediciones: readonly T[],
  maximo = 2,
): T[] {
  const orden = ediciones
    .filter((e) => e.situacion !== "FINALIZADA")
    .sort((a, b) => a.fechaInicio.getTime() - b.fechaInicio.getTime());
  const elegidas: T[] = [];
  for (const e of orden) {
    if (e.estado && elegidas.some((x) => x.estado?.slug === e.estado?.slug)) continue;
    elegidas.push(e);
    if (elegidas.length === maximo) break;
  }
  return elegidas;
}
