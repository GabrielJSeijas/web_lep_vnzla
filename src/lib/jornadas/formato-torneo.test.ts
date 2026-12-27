import { describe, expect, it } from "vitest";
import {
  horariosDeFormato,
  normalizarFormatoTorneo,
  partidosPorSerieDe,
} from "./formato-torneo";

describe("formato-torneo", () => {
  it("normaliza CARACAS e INTERIOR correctamente", () => {
    expect(normalizarFormatoTorneo("CARACAS")).toBe("CARACAS");
    expect(normalizarFormatoTorneo("INTERIOR")).toBe("INTERIOR");
    expect(normalizarFormatoTorneo("REGIONES")).toBe("INTERIOR");
  });

  it("define 3 partidos por serie en Caracas y 2 en Regiones", () => {
    expect(partidosPorSerieDe("CARACAS")).toBe(3);
    expect(partidosPorSerieDe("INTERIOR")).toBe(2);
  });

  it("define horarios 10:30/14:00/17:30 en Caracas y 17:30/20:00 en Regiones", () => {
    expect(horariosDeFormato("CARACAS").map((h) => h.value)).toEqual([
      "10:30",
      "14:00",
      "17:30",
    ]);
    expect(horariosDeFormato("INTERIOR").map((h) => h.value)).toEqual([
      "17:30",
      "20:00",
    ]);
  });
});
