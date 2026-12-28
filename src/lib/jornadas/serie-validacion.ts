// Reglas puras para validar alineaciones de una serie (3 partidos, 2+2 jugadores
// por partido sin repetir jugador dentro de la serie) y calcular el ganador por sets.

export interface DueloAlineacionInput {
  orden: number;
  localJugadoresIds: number[];
  visitanteJugadoresIds: number[];
}

export interface SetDuelo {
  local: number;
  visitante: number;
}

export function validarAlineacionSerie(
  duelos: DueloAlineacionInput[],
): { ok: true } | { ok: false; error: string } {
  const vistosLocal = new Set<number>();
  const vistosVis = new Set<number>();

  for (const d of duelos) {
    if (d.localJugadoresIds.length > 2) {
      return { ok: false, error: `Partido ${d.orden}: máximo 2 jugadores locales.` };
    }
    if (d.visitanteJugadoresIds.length > 2) {
      return { ok: false, error: `Partido ${d.orden}: máximo 2 jugadores visitantes.` };
    }

    for (const jId of d.localJugadoresIds) {
      if (vistosLocal.has(jId)) {
        return {
          ok: false,
          error: `Hay un jugador local repetido en más de un partido de la serie (Partido ${d.orden}).`,
        };
      }
      vistosLocal.add(jId);
    }

    for (const jId of d.visitanteJugadoresIds) {
      if (vistosVis.has(jId)) {
        return {
          ok: false,
          error: `Hay un jugador visitante repetido en más de un partido de la serie (Partido ${d.orden}).`,
        };
      }
      vistosVis.add(jId);
    }
  }

  return { ok: true };
}

export function calcularGanadorDuelo(
  sets: SetDuelo[],
  localId: number,
  visitanteId: number,
): number | null {
  let setsLocal = 0;
  let setsVis = 0;
  for (const s of sets) {
    if (s.local > s.visitante) setsLocal += 1;
    else if (s.visitante > s.local) setsVis += 1;
  }
  if (setsLocal > setsVis) return localId;
  if (setsVis > setsLocal) return visitanteId;
  return null;
}
