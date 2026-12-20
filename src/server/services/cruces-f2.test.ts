import { describe, expect, it } from "vitest";
import { construirSerieId, expandirCrucesASeries, generarCrucesHibrido } from "./cruces";

const clave = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

function rngDeterminista(semilla = 42) {
  let s = semilla;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe("RF-02 · generarCrucesHibrido", () => {
  it("genera round-robin exacto cuando J = N - 1 (N par)", () => {
    const equipos = [1, 2, 3, 4];
    const cruces = generarCrucesHibrido(equipos, 3, { rng: rngDeterminista() });
    // 4 equipos -> 3 jornadas * 2 partidos = 6 partidos únicos
    expect(cruces).toHaveLength(6);
    const pares = new Set(cruces.map((c) => clave(c.localId, c.visitanteId)));
    expect(pares.size).toBe(6);
  });

  it("genera subconjunto equilibrado cuando J < N - 1", () => {
    const equipos = [1, 2, 3, 4, 5, 6];
    const cruces = generarCrucesHibrido(equipos, 3, { rng: rngDeterminista(7) });
    // 3 jornadas * 3 partidos = 9 partidos
    expect(cruces).toHaveLength(9);
    const jornadas = new Set(cruces.map((c) => c.jornada));
    expect([...jornadas].sort()).toEqual([1, 2, 3]);
    const pares = new Set(cruces.map((c) => clave(c.localId, c.visitanteId)));
    expect(pares.size).toBe(9);
  });

  it("soporta N impar con descansos (ningún equipo juega dos veces en la misma jornada)", () => {
    const equipos = [10, 20, 30, 40, 50];
    const cruces = generarCrucesHibrido(equipos, 5, { rng: rngDeterminista(13) });
    // 5 equipos -> 5 jornadas, 2 partidos por jornada = 10 partidos
    expect(cruces).toHaveLength(10);
    for (let j = 1; j <= 5; j++) {
      const delDia = cruces.filter((c) => c.jornada === j);
      expect(delDia).toHaveLength(2);
      const vistos = delDia.flatMap((c) => [c.localId, c.visitanteId]);
      expect(new Set(vistos).size).toBe(4);
    }
  });

  it("rellena aleatoriamente cuando J > N - 1 sin repetir cruces en jornadas consecutivas", () => {
    const equipos = [1, 2, 3, 4, 5, 6];
    const cruces = generarCrucesHibrido(equipos, 8, { rng: rngDeterminista(99) });
    expect(cruces).toHaveLength(8 * 3);

    for (let j = 1; j < 8; j++) {
      const actual = new Set(
        cruces.filter((c) => c.jornada === j).map((c) => clave(c.localId, c.visitanteId)),
      );
      const siguiente = cruces.filter((c) => c.jornada === j + 1);
      for (const c of siguiente) {
        expect(actual.has(clave(c.localId, c.visitanteId))).toBe(false);
      }
    }
  });

  it("devuelve vacío si hay menos de 2 equipos o 0 jornadas", () => {
    expect(generarCrucesHibrido([1], 3)).toEqual([]);
    expect(generarCrucesHibrido([1, 2, 3], 0)).toEqual([]);
  });

  it("expande cada cruce a una serie de 3 duelos con el mismo serieId y ordenEnSerie 1,2,3", () => {
    const cruces = generarCrucesHibrido([1, 2, 3, 4], 1, { rng: rngDeterminista(5) });
    const duelos = expandirCrucesASeries(cruces, { edicionId: 10, categoriaId: 2, grupo: "b" });
    expect(duelos).toHaveLength(cruces.length * 3);
    for (const c of cruces) {
      const id = construirSerieId({
        fase: "GRUPOS",
        edicionId: 10,
        categoriaId: 2,
        etiqueta: "B",
        jornada: c.jornada,
        localId: c.localId,
        visitanteId: c.visitanteId,
      });
      const deSerie = duelos.filter((d) => d.serieId === id);
      expect(deSerie).toHaveLength(3);
      expect(deSerie.map((d) => d.ordenEnSerie)).toEqual([1, 2, 3]);
      expect(deSerie.every((d) => d.grupo === "B")).toBe(true);
    }
  });
});
