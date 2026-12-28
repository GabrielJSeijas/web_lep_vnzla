import { describe, expect, it } from "vitest";
import { claveAleatoria, mensajeCredenciales, slugUsuario, usuarioSugerido } from "./credenciales";

describe("credenciales de equipo", () => {
  it("la clave cumple el mínimo del servidor y no repite entre llamadas", () => {
    const a = claveAleatoria();
    expect(a.length).toBeGreaterThanOrEqual(10);
    expect(claveAleatoria(4).length).toBe(10);
    expect(a).not.toBe(claveAleatoria());
  });
  it("la clave no usa caracteres ambiguos", () => {
    for (let i = 0; i < 50; i++) expect(claveAleatoria(20)).not.toMatch(/[0O1lI]/);
  });
  it("el usuario sugerido cumple el patrón del servidor", () => {
    const u = usuarioSugerido({ marca: null, empresa: "Distribuidora Ándina C.A.", sufijo: "B", categoria: "6.ª" });
    expect(u).toMatch(/^[a-z0-9._-]{3,}$/);
    expect(u).toBe("distribuidora-andi-b-6");
  });
  it("sin sufijo ni marca no deja guiones sobrantes", () => {
    expect(usuarioSugerido({ marca: "Sol", empresa: "Banco", sufijo: "", categoria: "S11" })).toBe("sol-s11");
    expect(slugUsuario("  ¡Hola   Mundo!  ")).toBe("hola-mundo");
  });
  it("el mensaje de WhatsApp incluye usuario y clave", () => {
    const m = mensajeCredenciales({ equipo: "Sol A", usuario: "sol-a", clave: "Abc234xyz9", url: "https://x/equipo" });
    expect(m).toContain("sol-a");
    expect(m).toContain("Abc234xyz9");
  });
});
