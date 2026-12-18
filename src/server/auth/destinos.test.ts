import { describe, expect, it } from "vitest";
import { DESTINO_POR_ROL } from "./destinos";

describe("destino tras iniciar sesión", () => {
  it("equipos a /equipo; mesa técnica y administrador a /admin", () => {
    expect(DESTINO_POR_ROL.EQUIPO).toBe("/equipo");
    expect(DESTINO_POR_ROL.MESA_TECNICA).toBe("/admin");
    expect(DESTINO_POR_ROL.ADMIN).toBe("/admin");
  });
});
