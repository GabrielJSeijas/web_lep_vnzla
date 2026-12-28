import { describe, expect, it } from "vitest";
import { calcularGanadorDuelo, validarAlineacionSerie } from "./serie-validacion";

describe("serie-validacion", () => {
  it("rechaza jugadores repetidos dentro de los 3 partidos del mismo equipo", () => {
    const res = validarAlineacionSerie([
      { orden: 1, localJugadoresIds: [1, 2], visitanteJugadoresIds: [11, 12] },
      { orden: 2, localJugadoresIds: [2, 3], visitanteJugadoresIds: [13, 14] },
      { orden: 3, localJugadoresIds: [5, 6], visitanteJugadoresIds: [15, 16] },
    ]);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/repetido/i);
    }
  });

  it("permite 6 jugadores distintos por equipo distribuidos 2 por partido", () => {
    const res = validarAlineacionSerie([
      { orden: 1, localJugadoresIds: [1, 2], visitanteJugadoresIds: [11, 12] },
      { orden: 2, localJugadoresIds: [3, 4], visitanteJugadoresIds: [13, 14] },
      { orden: 3, localJugadoresIds: [5, 6], visitanteJugadoresIds: [15, 16] },
    ]);
    expect(res.ok).toBe(true);
  });

  it("permite guardar alineaciones parciales sin jugadores repetidos", () => {
    const res = validarAlineacionSerie([
      { orden: 1, localJugadoresIds: [1, 2], visitanteJugadoresIds: [11, 12] },
      { orden: 2, localJugadoresIds: [], visitanteJugadoresIds: [] },
      { orden: 3, localJugadoresIds: [], visitanteJugadoresIds: [] },
    ]);
    expect(res.ok).toBe(true);
  });

  it("calcula el ganador del duelo por sets ganados", () => {
    expect(
      calcularGanadorDuelo(
        [
          { local: 6, visitante: 3 },
          { local: 6, visitante: 4 },
        ],
        10,
        20,
      ),
    ).toBe(10);
    expect(
      calcularGanadorDuelo(
        [
          { local: 4, visitante: 6 },
          { local: 6, visitante: 2 },
          { local: 8, visitante: 10 },
        ],
        10,
        20,
      ),
    ).toBe(20);
  });
});
