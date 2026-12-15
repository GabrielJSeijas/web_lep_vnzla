import { beforeEach, describe, expect, it, vi } from "vitest";

// La guarda de las Server Actions: se prueba aparte del navegador porque el
// proxy ya frena las peticiones sin cookie antes de que lleguen a la acción.
const { usuario, leerCookie } = vi.hoisted(() => ({
  usuario: { findUnique: vi.fn() },
  leerCookie: vi.fn(),
}));
vi.mock("../db", () => ({ db: { usuario } }));
vi.mock("./sesion", () => ({ leerCookie }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { accion } from "../actions/admin/base";
import { AccesoDenegado, requireRol } from "./guardas";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;
const fila = (extra: object = {}) => ({ id: 1, usuario: "mesa", rol: "MESA_TECNICA", activo: true, tokenVersion: 0, ...extra });

beforeEach(() => {
  usuario.findUnique.mockReset();
  leerCookie.mockReset();
});

describe("requireRol", () => {
  it("sin cookie: niega", async () => {
    leerCookie.mockResolvedValue(null);
    await expect(requireRol(PANEL)).rejects.toBeInstanceOf(AccesoDenegado);
  });

  it("rol EQUIPO en una acción del panel: niega", async () => {
    leerCookie.mockResolvedValue({ id: 5, rol: "EQUIPO", tokenVersion: 0 });
    usuario.findUnique.mockResolvedValue(fila({ id: 5, rol: "EQUIPO" }));
    await expect(requireRol(PANEL)).rejects.toThrow("No tienes permiso para esto");
  });

  it("el rol sale de la base, no del token: un token que dice ADMIN no sirve si en la base es EQUIPO", async () => {
    leerCookie.mockResolvedValue({ id: 5, rol: "ADMIN", tokenVersion: 0 });
    usuario.findUnique.mockResolvedValue(fila({ id: 5, rol: "EQUIPO" }));
    await expect(requireRol(PANEL)).rejects.toBeInstanceOf(AccesoDenegado);
  });

  it("tokenVersion distinto (clave cambiada o usuario desactivado): niega", async () => {
    leerCookie.mockResolvedValue({ id: 1, rol: "MESA_TECNICA", tokenVersion: 0 });
    usuario.findUnique.mockResolvedValue(fila({ tokenVersion: 1 }));
    await expect(requireRol(PANEL)).rejects.toThrow("Inicia sesión para continuar");
  });

  it("usuario inactivo: niega", async () => {
    leerCookie.mockResolvedValue({ id: 1, rol: "MESA_TECNICA", tokenVersion: 0 });
    usuario.findUnique.mockResolvedValue(fila({ activo: false }));
    await expect(requireRol(PANEL)).rejects.toBeInstanceOf(AccesoDenegado);
  });

  it("MESA_TECNICA válida: pasa", async () => {
    leerCookie.mockResolvedValue({ id: 1, rol: "MESA_TECNICA", tokenVersion: 0 });
    usuario.findUnique.mockResolvedValue(fila());
    await expect(requireRol(PANEL)).resolves.toMatchObject({ usuario: "mesa", rol: "MESA_TECNICA" });
  });
});

describe("accion() de las Server Actions del panel", () => {
  it("sin sesión no ejecuta nada y avisa", async () => {
    leerCookie.mockResolvedValue(null);
    const trabajo = vi.fn();
    const r = await accion(PANEL, trabajo);
    expect(trabajo).not.toHaveBeenCalled();
    expect(r).toEqual({ ok: false, mensaje: "Inicia sesión para continuar" });
  });

  it("MESA_TECNICA no puede ejecutar lo que es solo de ADMIN", async () => {
    leerCookie.mockResolvedValue({ id: 1, rol: "MESA_TECNICA", tokenVersion: 0 });
    usuario.findUnique.mockResolvedValue(fila());
    const trabajo = vi.fn();
    const r = await accion(["ADMIN"], trabajo);
    expect(trabajo).not.toHaveBeenCalled();
    expect(r).toEqual({ ok: false, mensaje: "No tienes permiso para esto" });
  });

  it("un error inesperado llega como mensaje, sin detalles internos", async () => {
    leerCookie.mockResolvedValue({ id: 1, rol: "MESA_TECNICA", tokenVersion: 0 });
    usuario.findUnique.mockResolvedValue(fila());
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await accion(PANEL, async () => {
      throw new Error("clave de la base: secreto");
    });
    expect(r).toMatchObject({ ok: false });
    expect(JSON.stringify(r)).not.toContain("secreto");
  });
});
