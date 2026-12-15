import { describe, expect, it } from "vitest";
import { generarCruces } from "./cruces";

const pares = (c: { localId: number; visitanteId: number }[]) =>
  c.map((x) => [x.localId, x.visitanteId].sort((a, b) => a - b).join("-"));

describe("generarCruces", () => {
  it("con 4 equipos hay 6 partidos en 3 jornadas y nadie repite pareja", () => {
    const c = generarCruces([1, 2, 3, 4]);
    expect(c).toHaveLength(6);
    expect(new Set(pares(c)).size).toBe(6);
    expect(new Set(c.map((x) => x.jornada))).toEqual(new Set([1, 2, 3]));
  });

  it("cada equipo juega una sola vez por jornada", () => {
    for (const n of [4, 5, 6]) {
      const ids = Array.from({ length: n }, (_, i) => i + 1);
      const c = generarCruces(ids);
      const porJornada = Map.groupBy(c, (x) => x.jornada);
      for (const lista of porJornada.values()) {
        const vistos = lista.flatMap((x) => [x.localId, x.visitanteId]);
        expect(new Set(vistos).size).toBe(vistos.length);
      }
    }
  });

  it("con número impar descansa uno por jornada: 5 equipos, 10 partidos, 5 jornadas", () => {
    const c = generarCruces([1, 2, 3, 4, 5]);
    expect(c).toHaveLength(10);
    expect(new Set(c.map((x) => x.jornada)).size).toBe(5);
    expect(new Set(pares(c)).size).toBe(10);
  });

  it("es idempotente: sin partidos nuevos que crear si ya existen todos", () => {
    const primera = generarCruces([1, 2, 3, 4]);
    expect(generarCruces([1, 2, 3, 4], primera)).toEqual([]);
  });

  it("no duplica un partido existente aunque esté con local y visitante invertidos", () => {
    const c = generarCruces([1, 2, 3], [{ localId: 2, visitanteId: 1 }]);
    expect(c).toHaveLength(2);
    expect(pares(c)).not.toContain("1-2");
  });

  it("menos de dos equipos no genera nada y ignora ids repetidos", () => {
    expect(generarCruces([])).toEqual([]);
    expect(generarCruces([7])).toEqual([]);
    expect(generarCruces([1, 1, 2])).toHaveLength(1);
  });
});
