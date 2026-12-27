import { formatearBloques, type BloqueHorario, type Formato } from "@/lib/formato";

/**
 * Bloques de juego por defecto de cada formato (diseñadora, 26-12). Pueden moverse media hora.
 * TODO(back): S8, bloques editables desde el panel por formato o por parada; mientras tanto se usan estos valores.
 * Caracas: tres bloques hasta las 9:00 p. m. Regiones: dos bloques de dos horas desde las 5:30 p. m.
 */
const BLOQUES_POR_DEFECTO: Record<Formato, readonly BloqueHorario[]> = {
  CARACAS: [
    { inicio: "10:30", fin: "14:00" },
    { inicio: "14:00", fin: "17:30" },
    { inicio: "17:30", fin: "21:00" },
  ],
  INTERIOR: [
    { inicio: "17:30", fin: "19:30" },
    { inicio: "20:00", fin: "22:00" },
  ],
};

export function bloquesHorarios(formato: Formato): readonly BloqueHorario[] {
  return BLOQUES_POR_DEFECTO[formato];
}

/** Línea de horario que ve el público, armada con los bloques de la parada. */
export function lineaHorario(formato: Formato): string {
  return formatearBloques(formato, bloquesHorarios(formato));
}
