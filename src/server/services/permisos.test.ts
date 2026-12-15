import { describe, expect, it } from "vitest";
import { puedeGestionarUsuario } from "./permisos";

describe("puedeGestionarUsuario", () => {
  it("ADMIN gestiona a cualquiera", () => {
    for (const r of ["ADMIN", "MESA_TECNICA", "EQUIPO", "PATROCINANTE"] as const) {
      expect(puedeGestionarUsuario("ADMIN", r)).toBe(true);
    }
  });
  it("MESA_TECNICA solo gestiona equipos", () => {
    expect(puedeGestionarUsuario("MESA_TECNICA", "EQUIPO")).toBe(true);
    expect(puedeGestionarUsuario("MESA_TECNICA", "ADMIN")).toBe(false);
    expect(puedeGestionarUsuario("MESA_TECNICA", "MESA_TECNICA")).toBe(false);
    expect(puedeGestionarUsuario("MESA_TECNICA", "PATROCINANTE")).toBe(false);
  });
  it("EQUIPO y PATROCINANTE no gestionan a nadie", () => {
    expect(puedeGestionarUsuario("EQUIPO", "EQUIPO")).toBe(false);
    expect(puedeGestionarUsuario("PATROCINANTE", "EQUIPO")).toBe(false);
  });
});
