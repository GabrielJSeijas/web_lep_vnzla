import type { Situacion } from "./formato";

type ConFecha = { situacion: Situacion; fechaInicio: Date };

const SITUACIONES_DESTACADAS = new Set<Situacion>([
  "EN_JUEGO",
  "INSCRIPCIONES_ABIERTAS",
  "INSCRIPCIONES_CERRADAS",
]);

function prioridadSituacion(s: Situacion): number {
  return s === "EN_JUEGO" ? 0 : 1;
}

function compararParadas<T extends ConFecha>(a: T, b: T): number {
  const pa = prioridadSituacion(a.situacion);
  const pb = prioridadSituacion(b.situacion);
  if (pa !== pb) return pa - pb;
  return a.fechaInicio.getTime() - b.fechaInicio.getTime();
}

/**
 * Parada que el home destaca:
 * - Solo considera paradas en `EN_JUEGO`, `INSCRIPCIONES_ABIERTAS` o `INSCRIPCIONES_CERRADAS`.
 * - Prioriza `EN_JUEGO` sobre las de inscripciones, y desempata por fechaInicio más próxima.
 * - Si no hay ninguna en esos estados, devuelve null.
 */
export function elegirParadaDestacada<T extends ConFecha>(ediciones: readonly T[]): T | null {
  const activas = ediciones.filter((e) => SITUACIONES_DESTACADAS.has(e.situacion));
  if (activas.length === 0) return null;
  return [...activas].sort(compararParadas)[0] ?? null;
}

/**
 * Hasta dos paradas a la vez en el home:
 * - Solo incluye paradas en `EN_JUEGO`, `INSCRIPCIONES_ABIERTAS` o `INSCRIPCIONES_CERRADAS`.
 * - `EN_JUEGO` va primero (izquierda) e inscripciones después (derecha).
 * - Desempate por `fechaInicio` más próxima.
 * - Cada una de un estado distinto (Caracas no ocupa los dos lugares con sus dos ediciones).
 */
export function elegirParadasDestacadas<T extends ConFecha & { estado?: { slug: string } }>(
  ediciones: readonly T[],
  maximo = 2,
): T[] {
  const orden = ediciones
    .filter((e) => SITUACIONES_DESTACADAS.has(e.situacion))
    .sort(compararParadas);
  const elegidas: T[] = [];
  for (const e of orden) {
    if (e.estado && elegidas.some((x) => x.estado?.slug === e.estado?.slug)) continue;
    elegidas.push(e);
    if (elegidas.length === maximo) break;
  }
  return elegidas;
}
