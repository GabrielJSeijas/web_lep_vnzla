import type { Formato } from "@/lib/formato";

/**
 * Bloques horarios de una parada, de un dato editable.
 * TODO(back): S8, bloques editables por formato o parada (D-7 aún sin horas confirmadas) — ver "Recomendaciones de Backend" en el reporte
 * Mientras no exista el dato devuelve null y la página muestra «Por confirmar»; no se escriben horas a mano.
 */
export function bloquesHorarios(formato: Formato): string[] | null {
  void formato;
  return null;
}
