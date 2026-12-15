import "server-only";

export type SetMarcador = { local: number; visitante: number };

export type ValidacionMarcador =
  | { ok: true; ganador: "local" | "visitante"; setsLocal: number; setsVisitante: number }
  | { ok: false; error: string };

// Partido: dos sets a 6 juegos y, si se empata 1-1, super tie-break a 10 puntos.
const MAX_JUEGOS_ENTERO = 6;

function ganaSet(a: number, b: number) {
  // 6-0 … 6-4, 7-5 y 7-6
  return (a === 6 && b <= 4) || (a === 7 && (b === 5 || b === 6));
}

function ganaSuperTieBreak(a: number, b: number) {
  // A 10 con 2 de ventaja; si se pasa de 10, la ventaja es exactamente 2.
  return a >= 10 && a - b >= 2 && (a === 10 || a - b === 2);
}

const lado = (a: number, b: number) => (a > b ? "local" : "visitante");

/**
 * Valida un marcador de pádel. `sets` trae el set 1, el set 2 y, si hubo,
 * el super tie-break (los puntos del super tie-break, no juegos).
 */
export function validarMarcador(sets: SetMarcador[]): ValidacionMarcador {
  if (sets.length < 2) return { ok: false, error: "Faltan los dos primeros sets" };
  if (sets.length > 3) return { ok: false, error: "Un partido tiene como máximo dos sets y un super tie-break" };

  let local = 0;
  let visitante = 0;
  for (const [i, s] of sets.slice(0, 2).entries()) {
    const [mayor, menor] = s.local > s.visitante ? [s.local, s.visitante] : [s.visitante, s.local];
    if (!Number.isInteger(s.local) || !Number.isInteger(s.visitante) || s.local < 0 || s.visitante < 0) {
      return { ok: false, error: `El set ${i + 1} tiene un marcador inválido` };
    }
    if (!ganaSet(mayor, menor)) {
      return {
        ok: false,
        error: `El set ${i + 1} no es válido: se gana a ${MAX_JUEGOS_ENTERO} con 2 de ventaja, o 7-5 y 7-6`,
      };
    }
    if (s.local > s.visitante) local++;
    else visitante++;
  }

  if (local !== visitante) {
    if (sets.length === 3) {
      return { ok: false, error: "Con 2-0 en sets no hay super tie-break" };
    }
    return { ok: true, ganador: lado(local, visitante), setsLocal: local, setsVisitante: visitante };
  }

  const stb = sets[2];
  if (!stb) return { ok: false, error: "Con 1-1 en sets falta el super tie-break a 10 puntos" };
  const [mayor, menor] = stb.local > stb.visitante ? [stb.local, stb.visitante] : [stb.visitante, stb.local];
  if (!ganaSuperTieBreak(mayor, menor)) {
    return { ok: false, error: "El super tie-break se gana a 10 puntos con 2 de ventaja" };
  }
  const g = lado(stb.local, stb.visitante);
  return {
    ok: true,
    ganador: g,
    setsLocal: local + (g === "local" ? 1 : 0),
    setsVisitante: visitante + (g === "visitante" ? 1 : 0),
  };
}
