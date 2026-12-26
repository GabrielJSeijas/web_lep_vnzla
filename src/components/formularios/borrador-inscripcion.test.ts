import { describe, expect, it } from "vitest";
import { parsearBorrador, tieneDatosBorrador } from "./borrador-inscripcion";

describe("borrador-inscripcion", () => {
  it("detecta cuando un borrador está vacío o tiene datos", () => {
    expect(tieneDatosBorrador(null)).toBe(false);
    expect(tieneDatosBorrador({ campos: { empresa: "   " }, filas: [], siguiente: 0, guardadoEn: "" })).toBe(false);
    expect(tieneDatosBorrador({ campos: { empresa: "Acme" }, filas: [], siguiente: 0, guardadoEn: "" })).toBe(true);
    expect(tieneDatosBorrador({ campos: {}, filas: [0], siguiente: 1, guardadoEn: "" })).toBe(true);
    expect(tieneDatosBorrador({ campos: { aceptaContacto: true }, filas: [], siguiente: 0, guardadoEn: "" })).toBe(true);
  });

  it("parsea JSON válido y corrige `siguiente` si quedó desfasado", () => {
    const raw = JSON.stringify({
      campos: { empresa: "Acme", delegadoEsCapitan: true },
      filas: [0, 3],
      siguiente: 1,
      guardadoEn: "2026-12-22T12:00:00.000Z",
    });
    const b = parsearBorrador(raw);
    expect(b).not.toBeNull();
    expect(b?.campos.empresa).toBe("Acme");
    expect(b?.filas).toEqual([0, 3]);
    expect(b?.siguiente).toBe(4);
  });

  it("descarta JSON corrupto o incompleto", () => {
    expect(parsearBorrador(null)).toBeNull();
    expect(parsearBorrador("{no es json")).toBeNull();
    expect(parsearBorrador(JSON.stringify({ empresa: "sin campos" }))).toBeNull();
  });
});
