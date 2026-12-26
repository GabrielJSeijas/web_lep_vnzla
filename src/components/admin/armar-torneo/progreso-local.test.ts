import { describe, expect, it } from "vitest";
import {
  guardarProgresoLocal,
  leerProgresoLocal,
  limpiarProgresoLocal,
  type ProgresoLocalArmado,
} from "./progreso-local";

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

describe("progreso-local (localStorage)", () => {
  const muestra: ProgresoLocalArmado = {
    grupoPorEquipo: { 1: "A", 2: "B" },
    gruposPorCat: { 10: ["A", "B"] },
    partidos: [],
    actualizadoEn: "2026-12-26T23:30:00.000Z",
  };

  it("guarda, lee por edicionId y limpia correctamente", () => {
    const storage = crearMemoria();
    guardarProgresoLocal(9, muestra, storage);

    expect(leerProgresoLocal(9, storage)).toEqual(muestra);
    expect(leerProgresoLocal(10, storage)).toBeNull();

    limpiarProgresoLocal(9, storage);
    expect(leerProgresoLocal(9, storage)).toBeNull();
  });

  it("ignora contenido corrupto sin lanzar error", () => {
    const storage = crearMemoria();
    storage.setItem("lep_progreso_armar_torneo:9", "{no-json");
    expect(leerProgresoLocal(9, storage)).toBeNull();
  });
});
