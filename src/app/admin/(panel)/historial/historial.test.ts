import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = __dirname;
const fuentes = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"));

describe("historial: solo lectura", () => {
  it("hay al menos una pantalla que revisar", () => expect(fuentes.length).toBeGreaterThan(0));

  for (const f of fuentes) {
    const codigo = readFileSync(join(dir, f), "utf8");
    it(`${f} no importa acciones de escritura`, () => {
      expect(codigo).not.toMatch(/server\/actions/);
      expect(codigo).not.toMatch(/["']use server["']/);
      expect(codigo).not.toMatch(/components\/fase2\/(Controles|DialogoMotivo)/);
      expect(codigo).not.toMatch(/mocks\//);
    });
    it(`${f} no tiene botones de editar ni borrar`, () => {
      expect(codigo).not.toMatch(/method=["']post["']/i);
      expect(codigo).not.toMatch(/\b(Editar|Eliminar|Borrar)\b/);
      expect(codigo).not.toMatch(/<button[^>]*type=["']submit["'][^>]*>\s*(Editar|Eliminar|Borrar)/);
    });
  }
});
