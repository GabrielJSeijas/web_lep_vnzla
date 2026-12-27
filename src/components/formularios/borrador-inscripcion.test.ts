import { describe, expect, it } from "vitest";
import { borradorVencido, CLAVE_BORRADOR_INSCRIPCION, esCampoExcluido, parsearBorrador, tieneDatosBorrador } from "./borrador-inscripcion";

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

  it("vence a los 7 días y un borrador sin fecha se descarta", () => {
    const base = { campos: { empresa: "Acme" }, filas: [], siguiente: 0 };
    const ahora = Date.parse("2027-01-10T12:00:00Z");
    expect(borradorVencido({ ...base, guardadoEn: "2027-01-04T12:00:00Z" }, ahora)).toBe(false);
    expect(borradorVencido({ ...base, guardadoEn: "2027-01-03T11:00:00Z" }, ahora)).toBe(true);
    expect(borradorVencido({ ...base, guardadoEn: "" }, ahora)).toBe(true);
  });

  it("usa una clave nueva, distinta de la que pudo guardar cédulas", () => {
    expect(CLAVE_BORRADOR_INSCRIPCION).not.toBe("lep:preinscripcion:borrador:v1");
  });

  it("no guarda cédula, fecha de nacimiento ni RIF", () => {
    for (const n of ["jugador-0-cedula", "jugador-13-nacimiento", "facturacionRif", "logo", "sitio_web"]) {
      expect(esCampoExcluido(n)).toBe(true);
    }
    for (const n of ["empresa", "jugador-0-nombre", "jugador-0-celular", "correo"]) {
      expect(esCampoExcluido(n)).toBe(false);
    }
  });
});
