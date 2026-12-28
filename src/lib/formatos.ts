// Única fuente de verdad de los dos formatos de la liga (guía, sección 5).
// Se copian a cada Edicion al crearla; la mesa técnica puede ajustarlos allí.
// Las pantallas leen siempre los valores de la edición, nunca de aquí.
export const FORMATOS = {
  INTERIOR: {
    precioJugador: 60,
    minimoEquipo: 240,
    minimoJugadores: 4,
    partidosGarantizados: 6,
    partidosFinal: 2,
  },
  CARACAS: {
    precioJugador: 85,
    minimoEquipo: 850,
    minimoJugadores: 10,
    partidosGarantizados: 18,
    partidosFinal: 6,
  },
} as const;

/** Partidos que juega cada equipo en una jornada de Caracas (reunión del 21-12). */
export const PARTIDOS_POR_JORNADA_CARACAS = 3;
