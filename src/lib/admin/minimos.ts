// Mínimo de jugadores aprobados para aprobar una inscripción, según el formato de la parada.
// Lógica pura: la usan el panel (para explicar) y el servidor (para exigirlo).

export type FormatoMinimo = "CARACAS" | "REGIONES";
export type MinimosAprobacion = Record<FormatoMinimo, number>;

/** Caracas 10 y Regiones 4. TODO(back): que el servidor los entregue (hoy son constantes). */
export const MINIMOS_APROBACION: MinimosAprobacion = { CARACAS: 10, REGIONES: 4 };

/** En la base el formato de Regiones se llama INTERIOR. */
export const formatoMinimo = (formato: string | null | undefined): FormatoMinimo | null =>
  formato === "CARACAS" ? "CARACAS" : formato === "INTERIOR" || formato === "REGIONES" ? "REGIONES" : null;

/** El mayor entre el mínimo del formato y el global de Ajustes (nunca baja del formato). */
export function minimoParaAprobar(minimos: MinimosAprobacion, formato: string | null | undefined, global = 0): number {
  const f = formatoMinimo(formato);
  return Math.max(global, f ? minimos[f] : 0);
}
