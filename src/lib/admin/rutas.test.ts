import { describe, expect, it } from "vitest";
import { esRutaGlobal, rutaBolsa, rutaEliminatorias, rutaEquipos, rutaGrilla, rutaHistorial, rutaPreinscripciones, rutaTorneoInteligente } from "./rutas";

describe("enlaces cruzados del panel", () => {
  it("W-03 → W-04, W-05 y W-06", () => {
    expect(rutaPreinscripciones({ estado: "nueva" })).toBe("/admin/preinscripciones?estado=nueva");
    expect(rutaEquipos({ filtro: "pendientes" })).toBe("/admin/equipos?filtro=pendientes");
    expect(rutaBolsa({ tab: "revisar" })).toBe("/admin/refuerzos?tab=revisar");
  });
  it("W-04 → W-05 con equipoId", () => {
    expect(rutaEquipos({ equipoId: 12 })).toBe("/admin/equipos?equipoId=12");
  });
  it("W-03 → W-08 con sinUbicar, conflictos y serieId", () => {
    expect(rutaGrilla({ sinUbicar: true })).toBe("/admin/fase2/horarios?sinUbicar=1");
    expect(rutaGrilla({ conflictos: true })).toBe("/admin/fase2/horarios?conflictos=1");
    expect(rutaGrilla({ serieId: "S-3" })).toBe("/admin/fase2/horarios?serieId=S-3");
  });
  it("W-11 → rutas de Stefano", () => {
    expect(rutaGrilla({ partidoId: 901 })).toBe("/admin/fase2/horarios?partidoId=901");
    expect(rutaEliminatorias({ cat: 2, llaveId: 7 })).toBe("/admin/fase2/eliminatorias?cat=2&llaveId=7");
    expect(rutaHistorial({ partidoId: 901 })).toBe("/admin/historial?partidoId=901");
    expect(rutaHistorial({ parada: "todas" })).toBe("/admin/historial?parada=todas");
  });
  it("sin parámetros no agrega «?»", () => {
    expect(rutaEquipos()).toBe("/admin/equipos");
    expect(rutaTorneoInteligente(true)).toBe("/admin/fase2/horarios");
    expect(rutaTorneoInteligente(false)).toBe("/admin/fase2/grupos");
  });
  it("rutas globales", () => {
    expect(esRutaGlobal("/admin/sedes")).toBe(true);
    expect(esRutaGlobal("/admin/equipos")).toBe(false);
  });
});
