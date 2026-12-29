import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  aplanarJugadoresDeEquipos,
  filtrarEquiposPorCategoria,
  filtrarJugadoresParada,
  ordenarEquiposPorNombre,
  type EquipoConJugadoresParaVista,
} from "./jugadores-global";

const equipoBase = (
  over: Partial<EquipoConJugadoresParaVista>,
): EquipoConJugadoresParaVista => ({
  id: 1,
  nombre: "Alpha",
  logoUrl: null,
  categoriaId: 10,
  codigoCategoria: "6A",
  categoria: "Sexta",
  situacion: "APROBADO",
  jugadores: [],
  ...over,
});

const jugadorBase = (id: number, nombre: string, apellido: string | null, cedula: string | null, over: Record<string, unknown> = {}) => ({
  id,
  nombre,
  apellido,
  cedula,
  fechaNacimiento: null,
  celular: null,
  correo: null,
  instagram: null,
  categoriaDeclaradaId: null,
  categoria: null,
  categoriaFederacion: "QUINTA" as const,
  categoriaLep: null,
  estado: "APROBADO" as const,
  notaRechazo: null,
  alertas: [],
  ...over,
});

describe("jugadores-parada (S2)", () => {
  it("ordena equipos alfabéticamente y los filtra por categoría", () => {
    const equipos = [
      equipoBase({ id: 3, nombre: "Zulia Pádel", categoriaId: 10 }),
      equipoBase({ id: 1, nombre: "Ávila Club", categoriaId: 20, categoria: "Suma 11", codigoCategoria: "S11" }),
      equipoBase({ id: 2, nombre: "Bancaribe", categoriaId: 10 }),
    ];

    expect(ordenarEquiposPorNombre(equipos).map((e) => e.nombre)).toEqual([
      "Ávila Club",
      "Bancaribe",
      "Zulia Pádel",
    ]);
    expect(filtrarEquiposPorCategoria(equipos, 10).map((e) => e.nombre)).toEqual([
      "Bancaribe",
      "Zulia Pádel",
    ]);
    expect(filtrarEquiposPorCategoria(equipos, null)).toHaveLength(3);
  });

  it("NO fusiona registros con la misma cédula si el jugador participa en 2 categorías/equipos", () => {
    const equipos = [
      equipoBase({
        id: 1,
        nombre: "Polar",
        categoriaId: 10,
        categoria: "Sexta",
        codigoCategoria: "6A",
        jugadores: [jugadorBase(101, "Juan", "Pérez", "V-12.345.678", { categoriaLep: "QUINTA" })],
      }),
      equipoBase({
        id: 2,
        nombre: "Bancaribe",
        categoriaId: 20,
        categoria: "Suma 11",
        codigoCategoria: "S11",
        jugadores: [jugadorBase(202, "Juan", "Pérez", "V12345678", { categoriaLep: "CUARTA" })],
      }),
    ];

    const filas = aplanarJugadoresDeEquipos(equipos);
    expect(filas).toHaveLength(2);
    expect(filas.map((f) => ({ id: f.id, equipoId: f.equipoId, categoriaLep: f.categoriaLep }))).toEqual([
      { id: 101, equipoId: 1, categoriaLep: "QUINTA" },
      { id: 202, equipoId: 2, categoriaLep: "CUARTA" },
    ]);
  });

  it("ordena alfabéticamente y filtra por categoría, equipo único, categoriaLep y texto", () => {
    const equipos = [
      equipoBase({
        id: 1,
        nombre: "Polar",
        categoriaId: 10,
        jugadores: [
          jugadorBase(1, "Zoe", "Mora", "V11111111", { categoriaLep: "SEXTA" }),
          jugadorBase(2, "Carlos", "Rivas", "V33333333", { categoriaLep: null }),
        ],
      }),
      equipoBase({
        id: 2,
        nombre: "Alfa",
        categoriaId: 20,
        categoria: "Suma 11",
        codigoCategoria: "S11",
        jugadores: [jugadorBase(3, "Ana", "Díaz", "V22222222", { categoriaLep: null })],
      }),
    ];

    const filas = aplanarJugadoresDeEquipos(equipos);
    expect(filas.map((f) => f.nombreCompleto)).toEqual(["Ana Díaz", "Carlos Rivas", "Zoe Mora"]);

    expect(filtrarJugadoresParada(filas, { categoriaId: 10 }).map((f) => f.nombreCompleto)).toEqual([
      "Carlos Rivas",
      "Zoe Mora",
    ]);
    expect(filtrarJugadoresParada(filas, { equipoId: 2 }).map((f) => f.nombreCompleto)).toEqual([
      "Ana Díaz",
    ]);
    expect(filtrarJugadoresParada(filas, { categoriaLep: "SIN_ASIGNAR" })).toHaveLength(2);
    expect(filtrarJugadoresParada(filas, { categoriaLep: "SEXTA" }).map((f) => f.nombreCompleto)).toEqual([
      "Zoe Mora",
    ]);
    expect(filtrarJugadoresParada(filas, { texto: "polar" })).toHaveLength(2);
    expect(filtrarJugadoresParada(filas, { texto: "v2222" }).map((f) => f.nombreCompleto)).toEqual([
      "Ana Díaz",
    ]);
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
