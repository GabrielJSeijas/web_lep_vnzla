import { describe, expect, it } from "vitest";
import { armarPodio, esCierreDeEdicion, frasePara, puedeConfirmarCierre, resumenCampeones } from "./contratos";

const bloqueo = { clave: "PARTIDOS_PENDIENTES" as const, texto: "3 partidos sin resultado" };

describe("cierre de edición", () => {
  it("la frase lleva la ciudad en mayúsculas", () => {
    expect(frasePara("Lechería")).toBe("FINALIZAR LECHERÍA");
  });
  it("no se confirma con bloqueos aunque la frase esté bien", () => {
    expect(puedeConfirmarCierre([bloqueo], "FINALIZAR LECHERÍA", "Lechería")).toBe(false);
  });
  it("sin bloqueos pide la frase, sin importar mayúsculas ni espacios", () => {
    expect(puedeConfirmarCierre([], "finalizar   lechería ", "Lechería")).toBe(true);
    expect(puedeConfirmarCierre([], "finalizar", "Lechería")).toBe(false);
    expect(puedeConfirmarCierre([], "", "Lechería")).toBe(false);
  });
});

describe("podio", () => {
  const filas = [
    { categoria: "6.ª", puesto: 2, equipo: "B" },
    { categoria: "6.ª", puesto: 1, equipo: "A" },
    { categoria: "7.ª", puesto: 1, equipo: "C" },
    { categoria: "7.ª", puesto: 4, equipo: "D" },
    { categoria: "7.ª", puesto: 5, equipo: "X" },
  ];
  it("ordena los puestos (1.º a 4.º), ignora los que no son podio y ordena categorías", () => {
    const p = armarPodio(filas);
    expect(p.map((c) => c.categoria)).toEqual(["6.ª", "7.ª"]);
    expect(p[0].puestos.map((x) => x.puesto)).toEqual([1, 2]);
    expect(p[1].puestos.map((x) => x.puesto)).toEqual([1, 4]);
  });
  it("resume solo campeones", () => {
    expect(resumenCampeones(armarPodio(filas))).toBe("6.ª: A · 7.ª: C");
    expect(resumenCampeones([])).toBe("");
  });
  it("conserva logoUrl en cada puesto cuando viene informado", () => {
    const p = armarPodio([
      { categoria: "6.ª", puesto: 1, equipo: "Maxi", logoUrl: "/uploads/logos/maxi.webp" },
      { categoria: "6.ª", puesto: 2, equipo: "Cima", logoUrl: null },
    ]);
    expect(p[0].puestos[0]).toEqual({ puesto: 1, equipo: "Maxi", logoUrl: "/uploads/logos/maxi.webp" });
    expect(p[0].puestos[1]).toEqual({ puesto: 2, equipo: "Cima" });
  });
  it("reconoce el cierre en el historial", () => {
    expect(esCierreDeEdicion({ situacion: "FINALIZADA" })).toBe(true);
    expect(esCierreDeEdicion({ situacion: "EN_JUEGO" })).toBe(false);
    expect(esCierreDeEdicion(null)).toBe(false);
  });
});
