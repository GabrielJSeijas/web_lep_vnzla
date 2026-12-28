import { describe, expect, it } from "vitest";
import { MINIMOS_APROBACION, formatoMinimo, minimoParaAprobar } from "./minimos";
import { faltantesParaAprobar, puedeAprobar } from "./revision";

describe("mínimo para aprobar", () => {
  it("Caracas pide 10 y Regiones 4", () => {
    expect(minimoParaAprobar(MINIMOS_APROBACION, "CARACAS")).toBe(10);
    expect(minimoParaAprobar(MINIMOS_APROBACION, "INTERIOR")).toBe(4);
    expect(formatoMinimo("INTERIOR")).toBe("REGIONES");
  });
  it("el global solo puede subirlo, no bajarlo", () => {
    expect(minimoParaAprobar(MINIMOS_APROBACION, "CARACAS", 0)).toBe(10);
    expect(minimoParaAprobar(MINIMOS_APROBACION, "INTERIOR", 6)).toBe(6);
  });
  it("sin formato conocido usa el global", () => {
    expect(minimoParaAprobar(MINIMOS_APROBACION, undefined, 3)).toBe(3);
  });
  it("con 9 de 10 no se puede aprobar y faltan 1", () => {
    expect(puedeAprobar(10, 9)).toBe(false);
    expect(faltantesParaAprobar(10, 9)).toBe(1);
    expect(puedeAprobar(4, 4)).toBe(true);
  });
});
