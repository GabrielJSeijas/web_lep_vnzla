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
