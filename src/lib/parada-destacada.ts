import type { Situacion } from "./formato";

type ConFecha = { situacion: Situacion; fechaInicio: Date };

/**
 * Parada que el home destaca: la de inscripciones abiertas más próxima; si no
 * hay, la que está en juego; si no, la próxima por abrir. Las finalizadas
 * nunca se destacan. Si no queda ninguna, devuelve null y el home no muestra el bloque.
 */
export function elegirParadaDestacada<T extends ConFecha>(ediciones: readonly T[]): T | null {
  const porFecha = (a: T, b: T) => a.fechaInicio.getTime() - b.fechaInicio.getTime();
  for (const situacion of ["INSCRIPCIONES_ABIERTAS", "EN_JUEGO", "PROXIMAMENTE"] as const) {
    const [primera] = ediciones.filter((e) => e.situacion === situacion).sort(porFecha);
    if (primera) return primera;
  }
  return null;
}
