import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  agruparJugadoresGlobal,
  filtrarJugadoresGlobal,
  normalizarCedulaClave,
  type RegistroJugadorGlobal,
} from "./jugadores-global";

const base = (over: Partial<RegistroJugadorGlobal>): RegistroJugadorGlobal => ({
  id: 1,
  nombre: "Juan",
  apellido: "Pérez",
  cedula: "V-12.345.678",
  categoriaFederacion: "QUINTA",
  categoriaLep: null,
  equipoId: 10,
  equipoNombre: "Alfa",
  categoriaCodigo: "6A",
  edicionId: 1,
  edicionLabel: "Caracas · Ed. 3 · 2026",
  ...over,
});

describe("jugadores-global (S2)", () => {
  it("normaliza cédulas para agrupar entre ediciones", () => {
    expect(normalizarCedulaClave("v-12.345.678")).toBe("V12345678");
    expect(normalizarCedulaClave("  ")).toBeNull();
    expect(normalizarCedulaClave(null)).toBeNull();
  });

  it("agrupa registros con la misma cédula y NO fusiona homónimos sin cédula", () => {
    const grupos = agruparJugadoresGlobal([
      base({ id: 1, cedula: "V-12.345.678", equipoNombre: "Alfa", edicionId: 1 }),
      base({ id: 2, cedula: "v12345678", equipoNombre: "Beta", edicionId: 2, categoriaLep: "CUARTA" }),
      base({ id: 3, nombre: "Luis Gómez", apellido: null, cedula: null, equipoNombre: "Gamma" }),
      base({ id: 4, nombre: "Luis Gómez", apellido: null, cedula: null, equipoNombre: "Delta" }),
    ]);

    expect(grupos).toHaveLength(3);
    const juan = grupos.find((g) => g.nombreCompleto === "Juan Pérez")!;
    expect(juan.jugadorIds).toEqual([1, 2]);
    expect(juan.participaciones).toHaveLength(2);
    expect(juan.categoriaLep).toBe("CUARTA");

    const luises = grupos.filter((g) => g.nombreCompleto === "Luis Gómez");
    expect(luises).toHaveLength(2);
  });

  it("ordena alfabéticamente y filtra por categoriaLep, SIN_ASIGNAR, edición y texto", () => {
    const grupos = agruparJugadoresGlobal([
      base({ id: 1, nombre: "Zoe", apellido: "Mora", cedula: "V11111111", categoriaLep: "SEXTA", edicionId: 1 }),
      base({ id: 2, nombre: "Ana", apellido: "Díaz", cedula: "V22222222", categoriaLep: null, edicionId: 2, equipoNombre: "Polar" }),
    ]);

    expect(grupos.map((g) => g.nombreCompleto)).toEqual(["Ana Díaz", "Zoe Mora"]);
    expect(filtrarJugadoresGlobal(grupos, { categoriaLep: "SIN_ASIGNAR" })).toHaveLength(1);
    expect(filtrarJugadoresGlobal(grupos, { categoriaLep: "SEXTA" })).toHaveLength(1);
    expect(filtrarJugadoresGlobal(grupos, { edicionId: 2 })[0]?.nombreCompleto).toBe("Ana Díaz");
    expect(filtrarJugadoresGlobal(grupos, { texto: "polar" })[0]?.nombreCompleto).toBe("Ana Díaz");
  });

  it("no guarda valor de categoriaLep ni cedula en Auditoria al actualizar", () => {
    const codigo = readFileSync(
      join(process.cwd(), "src/server/actions/admin/jugadores.ts"),
      "utf8",
    );
    const bloques = codigo.match(/await registrar\([\s\S]*?\);/g) ?? [];
    expect(bloques.length).toBeGreaterThanOrEqual(1);
    for (const b of bloques) {
      expect(/\bcategoriaLep\s*:/.test(b)).toBe(false);
      expect(/\bcedula\s*:/.test(b)).toBe(false);
    }
  });
});
