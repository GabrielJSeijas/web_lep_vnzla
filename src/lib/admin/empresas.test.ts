import { describe, expect, it } from "vitest";
import {
  ETIQUETA_PAQUETE,
  etiquetaEdicionCorta,
  parsearPatrocinioEdiciones,
  resumirAlcance,
} from "./empresas";

describe("helpers de empresas y patrocinio", () => {
  it("etiqueta los tres paquetes comerciales", () => {
    expect(ETIQUETA_PAQUETE.SILVER).toBe("Silver");
    expect(ETIQUETA_PAQUETE.GOLD).toBe("Gold");
    expect(ETIQUETA_PAQUETE.PLATINUM).toBe("Platinum");
  });

  it("resume edición corta con ciudad y número", () => {
    expect(etiquetaEdicionCorta({ ciudad: "Lechería", numero: 1 })).toBe("Lechería · 1.ª");
    expect(etiquetaEdicionCorta({ ciudad: "Caracas", numero: 4 })).toBe("Caracas · 4.ª");
  });

  it("parsea ediciones patrocinadas deduplicando por edicionId y validando paquete", () => {
    const json = JSON.stringify([
      { edicionId: 2, paquete: "GOLD" },
      { edicionId: 2, paquete: "PLATINUM" },
      { edicionId: 3, paquete: "INVALIDO" },
      { edicionId: "abc", paquete: "SILVER" },
      { edicionId: 4, paquete: null },
    ]);
    expect(parsearPatrocinioEdiciones(json)).toEqual([
      { edicionId: 2, paquete: "PLATINUM" },
      { edicionId: 3, paquete: null },
      { edicionId: 4, paquete: null },
    ]);
  });

  it("devuelve arreglo vacío si el JSON está vacío o roto", () => {
    expect(parsearPatrocinioEdiciones("")).toEqual([]);
    expect(parsearPatrocinioEdiciones("{no-es-json")).toEqual([]);
  });

  it("resume alcance para circuito, regional con paradas y regional sin paradas", () => {
    expect(
      resumirAlcance({
        nivel: "CIRCUITO",
        paquete: "PLATINUM",
        ediciones: [],
      }),
    ).toEqual([{ texto: "Circuito", paquete: "PLATINUM" }]);

    expect(
      resumirAlcance({
        nivel: "REGIONAL",
        paquete: null,
        ediciones: [
          { edicionId: 1, paquete: "GOLD", edicion: { id: 1, ciudad: "Lechería", numero: 1, temporada: 2027 } },
          { edicionId: 2, paquete: "SILVER", edicion: { id: 2, ciudad: "Caracas", numero: 4, temporada: 2027 } },
        ],
      }),
    ).toEqual([
      { texto: "Lechería · 1.ª", paquete: "GOLD" },
      { texto: "Caracas · 4.ª", paquete: "SILVER" },
    ]);

    expect(
      resumirAlcance({
        nivel: "REGIONAL",
        paquete: null,
        ediciones: [],
      }),
    ).toEqual([{ texto: "Por parada (sin asignar)", paquete: null }]);
  });
});
