import { describe, expect, it } from "vitest";
import { agruparMarcas } from "./marcas";

describe("agruparMarcas", () => {
  it("reparte por nivel y conserva el orden", () => {
    const r = agruparMarcas([
      { id: 1, nivel: "ALIADO" as const }, { id: 2, nivel: "CIRCUITO" as const },
      { id: 3, nivel: "REGIONAL" as const }, { id: 4, nivel: "ALIADO" as const },
    ]);
    expect(r.principales.map((x) => x.id)).toEqual([2, 3]);
    expect(r.aliados.map((x) => x.id)).toEqual([1, 4]);
  });
  it("sin patrocinantes deja los dos grupos vacíos", () => {
    expect(agruparMarcas([])).toEqual({ principales: [], aliados: [] });
  });
});
