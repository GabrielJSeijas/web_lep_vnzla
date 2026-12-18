import { describe, expect, it } from "vitest";
import { calcularCaducidad } from "./bolsa";
import { alertasDeCategoria } from "./categorias";
import { cupoLleno, mensajeCupoLleno } from "./cupo";
import { encontrarParecidas, normalizarNombre, siguienteSufijo } from "./empresas";

describe("cupo", () => {
  it("sin cupo nunca está lleno", () => expect(cupoLleno(null, 99)).toBe(false));
  it("se llena al alcanzar el cupo", () => {
    expect(cupoLleno(8, 7)).toBe(false);
    expect(cupoLleno(8, 8)).toBe(true);
  });
  it("mensaje literal", () =>
    expect(mensajeCupoLleno({ ciudad: "Caracas", fecha: "6 de marzo" })).toBe(
      "Cupo completo para esta parada. La próxima es Caracas, el 6 de marzo.",
    ));
});

describe("caducidad de la bolsa", () => {
  const hoy = new Date("2027-01-10T00:00:00Z");
  it("30 días si no hay cierre", () =>
    expect(calcularCaducidad(hoy, null).toISOString()).toBe("2027-02-09T00:00:00.000Z"));
  it("el cierre, si llega antes", () => {
    const cierre = new Date("2027-01-20T00:00:00Z");
    expect(calcularCaducidad(hoy, cierre)).toEqual(cierre);
  });
  it("30 días, si el cierre está más lejos o ya pasó", () => {
    expect(calcularCaducidad(hoy, new Date("2027-06-01T00:00:00Z")).toISOString()).toBe("2027-02-09T00:00:00.000Z");
    expect(calcularCaducidad(hoy, new Date("2026-12-01T00:00:00Z")).toISOString()).toBe("2027-02-09T00:00:00.000Z");
  });
});

describe("empresas", () => {
  it("normaliza tildes, signos y formas legales", () => {
    expect(normalizarNombre("Distribuidora Pérez, C.A.")).toBe("distribuidora perez");
  });
  it("encuentra parecidas", () => {
    const lista = [
      { nombre: "Empresas Polar", marca: null },
      { nombre: "Banco Plaza", marca: null },
    ];
    expect(encontrarParecidas("empresas polar c.a.", null, lista)).toHaveLength(1);
    expect(encontrarParecidas("Zetta", null, lista)).toHaveLength(0);
  });
  it("sufijos: sin sufijo, luego B (el primero pasa a A), luego C", () => {
    expect(siguienteSufijo([])).toBe("");
    expect(siguienteSufijo([""])).toBe("B");
    expect(siguienteSufijo(["A", "B"])).toBe("C");
  });
});

describe("alertas de categoría", () => {
  it("avisa de otra categoría y de cédula repetida", () => {
    const a = alertasDeCategoria(
      ["6A"],
      [
        { nombre: "Ana", cedula: "V1", categoria: "6A" },
        { nombre: "Luis", cedula: "V2", categoria: "M45" },
        { nombre: "Eva", cedula: "V3", categoria: "6A" },
      ],
      new Map([["V3", "Otra Empresa"]]),
    );
    expect(a.map((x) => x.jugador)).toEqual(["Luis", "Eva"]);
  });
});
