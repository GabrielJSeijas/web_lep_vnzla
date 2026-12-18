import "server-only";

export const DIAS_CADUCIDAD_BOLSA = 30;

/**
 * Cada publicación caduca a los 30 días o al cierre de inscripciones de la
 * próxima parada del estado, lo que pase primero. Sin fecha de cierre cargada
 * (o ya pasada) se usan los 30 días.
 */
export function calcularCaducidad(ahora: Date, cierreProximaParada: Date | null) {
  const treintaDias = new Date(ahora.getTime() + DIAS_CADUCIDAD_BOLSA * 86_400_000);
  if (!cierreProximaParada || cierreProximaParada <= ahora) return treintaDias;
  return cierreProximaParada < treintaDias ? cierreProximaParada : treintaDias;
}
