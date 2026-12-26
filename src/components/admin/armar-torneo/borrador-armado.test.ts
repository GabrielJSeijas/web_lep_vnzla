import { describe, expect, it } from "vitest";
import {
  guardarBorradorArmado,
  leerBorradorArmado,
  limpiarBorradorArmado,
  type BorradorArmadoLocal,
} from "./borrador-armado";

function crearMemoria(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => {
      m.delete(k);
    },
    setItem: (k, v) => {
      m.set(k, v);
    },
  };
}

describe("borrador-armado (localStorage)", () => {
  const muestra: BorradorArmadoLocal = {
    grupoPorEquipo: { 1: "A", 2: "B" },
    gruposPorCat: { 10: ["A", "B"] },
    partidos: [],
    actualizadoEn: "2026-12-26T23:30:00.000Z",
  };

  it("guarda, lee por edicionId y limpia correctamente", () => {
    const storage = crearMemoria();
    guardarBorradorArmado(9, muestra, storage);

    expect(leerBorradorArmado(9, storage)).toEqual(muestra);
    expect(leerBorradorArmado(10, storage)).toBeNull();

    limpiarBorradorArmado(9, storage);
    expect(leerBorradorArmado(9, storage)).toBeNull();
  });

  it("ignora contenido corrupto sin lanzar error", () => {
    const storage = crearMemoria();
    storage.setItem("lep_borrador_armar_torneo:9", "{no-json");
    expect(leerBorradorArmado(9, storage)).toBeNull();
  });
});
