import { describe, expect, it } from "vitest";
import { aplicarFiltro } from "./filtros";
import { telefonoVE, cedulaVE } from "./schemas";

describe("filtros de entrada", () => {
  it("el teléfono quita letras pero deja +58, espacios, guiones y paréntesis", () => {
    expect(aplicarFiltro("telefono", "+58 (414) 123-45.67")).toBe("+58 (414) 123-45.67");
    expect(aplicarFiltro("telefono", "04x14abc1234567")).toBe("04141234567");
    expect(aplicarFiltro("telefono", "+58+414")).toBe("+58414");
  });

  it("lo que deja el filtro del teléfono lo entiende el esquema del servidor", () => {
    expect(telefonoVE.parse(aplicarFiltro("telefono", "0414-123 45 67 ext"))).toBe("+584141234567");
  });

  it("la cédula admite V o E solo al inicio", () => {
    expect(aplicarFiltro("cedula", "v-12.345.678")).toBe("V-12.345.678");
    expect(aplicarFiltro("cedula", "E12345678")).toBe("E12345678");
    expect(aplicarFiltro("cedula", "12V345E")).toBe("12345");
    expect(aplicarFiltro("cedula", "abc 123")).toBe(" 123");
    expect(cedulaVE.parse(aplicarFiltro("cedula", "v-12.345.678"))).toBe("V12345678");
  });

  it("el entero deja solo dígitos", () => {
    expect(aplicarFiltro("entero", "6e-1 .+")).toBe("61");
  });

  it("el decimal toma la coma como punto y deja un solo punto", () => {
    expect(aplicarFiltro("decimal", "10,5")).toBe("10.5");
    expect(aplicarFiltro("decimal", "-66.1.2")).toBe("-66.12");
    expect(aplicarFiltro("decimal", "1-2")).toBe("12");
  });

  it("usuario y enlace salen en minúsculas y sin símbolos raros", () => {
    expect(aplicarFiltro("usuario", "Mesa Técnica_1")).toBe("mesatcnica_1");
    expect(aplicarFiltro("slug", "La Marina!")).toBe("lamarina");
  });

  it("la letra del equipo es una sola mayúscula", () => {
    expect(aplicarFiltro("letra", "b1")).toBe("B");
  });
});
