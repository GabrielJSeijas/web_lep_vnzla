import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Pantalla y componentes del historial: todo lo que forma parte de W-11.
const carpetas = [__dirname, join(__dirname, "../../../../components/admin/historial")];
const fuentes = carpetas.flatMap((dir) =>
  readdirSync(dir)
    .filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"))
    .map((f) => ({ nombre: f, codigo: readFileSync(join(dir, f), "utf8") })),
);

describe("historial: solo lectura", () => {
  it("hay pantallas que revisar", () => expect(fuentes.length).toBeGreaterThan(1));

  for (const { nombre, codigo } of fuentes) {
    it(`${nombre} no importa acciones de escritura`, () => {
      expect(codigo).not.toMatch(/server\/actions/);
      expect(codigo).not.toMatch(/["']use server["']/);
      expect(codigo).not.toMatch(/components\/fase2\/(Controles|DialogoMotivo)/);
      expect(codigo).not.toMatch(/mocks\//);
    });
    it(`${nombre} no tiene botones de editar ni borrar`, () => {
      expect(codigo).not.toMatch(/method=["']post["']/i);
      expect(codigo).not.toMatch(/\b(Editar|Eliminar|Borrar)\b/);
      expect(codigo).not.toMatch(/<form/i);
    });
  }
});
