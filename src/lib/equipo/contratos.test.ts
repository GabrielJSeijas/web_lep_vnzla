import { describe, expect, it } from "vitest";
import type { RivalResumenEquipo } from "@/server/queries/equipo";
import {
  etiquetaEdicionCorta,
  formatearHora12,
  marcadorParaEquipo,
  ordenarRivales,
} from "./contratos";

describe("formatearHora12", () => {
  it("convierte horas 24h a formato 12h legible", () => {
    expect(formatearHora12("10:30")).toBe("10:30 am");
    expect(formatearHora12("14:00")).toBe("2:00 pm");
    expect(formatearHora12("17:30")).toBe("5:30 pm");
    expect(formatearHora12("20:00")).toBe("8:00 pm");
    expect(formatearHora12("00:15")).toBe("12:15 am");
  });

  it("devuelve texto por defecto cuando no hay hora", () => {
    expect(formatearHora12(null)).toBe("Hora por confirmar");
    expect(formatearHora12("")).toBe("Hora por confirmar");
  });
});

describe("marcadorParaEquipo", () => {
  it("invierte el marcador cuando el equipo es visitante", () => {
    expect(marcadorParaEquipo({ localId: 1, marcador: "2–1" }, 1)).toBe("2–1");
    expect(marcadorParaEquipo({ localId: 1, marcador: "2–1" }, 2)).toBe("1–2");
    expect(marcadorParaEquipo({ localId: 1, marcador: null }, 2)).toBeNull();
  });
});

describe("ordenarRivales", () => {
  const base: RivalResumenEquipo[] = [
    {
      equipoId: 10,
      nombre: "A",
      logoUrl: null,
      grupo: "A",
      posicion: 1,
      pj: 1,
      pg: 1,
      pp: 0,
      puntos: 5,
      retirado: false,
      cruceConmigo: {
        partidoId: 1,
        jornada: 1,
        hora: "14:00",
        cancha: "1",
        fase: "GRUPOS",
        etiqueta: null,
        resultado: "GANADO",
        marcador: "2–1",
      },
    },
    {
      equipoId: 20,
      nombre: "B",
      logoUrl: null,
      grupo: "A",
      posicion: 2,
      pj: 0,
      pg: 0,
      pp: 0,
      puntos: 0,
      retirado: false,
      cruceConmigo: {
        partidoId: 2,
        jornada: 4,
        hora: "17:30",
        cancha: "2",
        fase: "GRUPOS",
        etiqueta: null,
        resultado: "PENDIENTE",
        marcador: null,
      },
    },
    {
      equipoId: 30,
      nombre: "C",
      logoUrl: null,
      grupo: "A",
      posicion: 3,
      pj: 0,
      pg: 0,
      pp: 0,
      puntos: 0,
      retirado: false,
      cruceConmigo: null,
    },
  ];

  it("ordena por posición y por próximo cruce pendiente", () => {
    expect(ordenarRivales(base, "posicion").map((r) => r.equipoId)).toEqual([10, 20, 30]);
    expect(ordenarRivales(base, "cruce").map((r) => r.equipoId)).toEqual([20, 10, 30]);
  });
});

describe("etiquetaEdicionCorta", () => {
  it("formatea ciudad y ordinal de edición", () => {
    expect(etiquetaEdicionCorta({ ciudad: "Caracas", numero: 3 })).toBe("Caracas · 3.ª edición");
    expect(etiquetaEdicionCorta({ ciudad: "Lechería", numero: 1 })).toBe("Lechería · 1.ª edición");
  });
});
