import { describe, expect, it } from "vitest";
import {
  etiquetaReglaPosicion,
  formatearReglaPosicion,
  parsearReglaPosicion,
  resolverReglaPosicion,
  validarGruposPares,
} from "./reglas-posicion";

describe("reglas-posicion", () => {
  describe("parsear y formatear reglas", () => {
    it("parsea y formatea regla por posición de grupo", () => {
      const regla = parsearReglaPosicion("POS:A:1");
      expect(regla).toEqual({ tipo: "POS", grupo: "A", posicion: 1 });
      expect(formatearReglaPosicion(regla!)).toBe("POS:A:1");
    });

    it("normaliza grupo a mayúsculas y rechaza posiciones inválidas", () => {
      expect(parsearReglaPosicion("pos:b:2")).toEqual({
        tipo: "POS",
        grupo: "B",
        posicion: 2,
      });
      expect(parsearReglaPosicion("POS:A:0")).toBeNull();
      expect(parsearReglaPosicion("POS:A:-1")).toBeNull();
      expect(parsearReglaPosicion("POS::1")).toBeNull();
      expect(parsearReglaPosicion("BASURA")).toBeNull();
      expect(parsearReglaPosicion(null)).toBeNull();
    });

    it("parsea y formatea reglas GANADOR y PERDEDOR por clave", () => {
      const g = parsearReglaPosicion("GANADOR:SEMI1");
      const p = parsearReglaPosicion("PERDEDOR:SEMI2");
      expect(g).toEqual({ tipo: "GANADOR", clave: "SEMI1" });
      expect(p).toEqual({ tipo: "PERDEDOR", clave: "SEMI2" });
      expect(formatearReglaPosicion(g!)).toBe("GANADOR:SEMI1");
      expect(formatearReglaPosicion(p!)).toBe("PERDEDOR:SEMI2");
    });

    it("genera etiquetas claras en español para 1 grupo y varios grupos", () => {
      expect(etiquetaReglaPosicion("POS:A:1", { multiplesGrupos: false })).toBe("1.º");
      expect(etiquetaReglaPosicion("POS:A:1", { multiplesGrupos: true })).toBe(
        "1.º Grupo A",
      );
      expect(etiquetaReglaPosicion("POS:B:2", { multiplesGrupos: true })).toBe(
        "2.º Grupo B",
      );
      expect(etiquetaReglaPosicion("GANADOR:SEMI1")).toBe("Ganador Semi 1");
      expect(etiquetaReglaPosicion("PERDEDOR:SEMI2")).toBe("Perdedor Semi 2");
      expect(etiquetaReglaPosicion("GANADOR:P-42")).toBe("Ganador P-42");
    });
  });

  describe("validarGruposPares (regla Caracas)", () => {
    it("aprueba grupos pares de cualquier tamaño (4, 6, 8)", () => {
      const res = validarGruposPares([
        { categoriaId: 1, categoriaNombre: "6.ª", grupo: "A", cantidadEquipos: 8 },
        { categoriaId: 1, categoriaNombre: "6.ª", grupo: "B", cantidadEquipos: 8 },
        { categoriaId: 2, categoriaNombre: "Master 45", grupo: "A", cantidadEquipos: 6 },
        { categoriaId: 3, categoriaNombre: "Suma 11", grupo: "A", cantidadEquipos: 4 },
      ]);
      expect(res.ok).toBe(true);
      expect(res.errores).toEqual([]);
    });

    it("rechaza grupos impares o vacíos", () => {
      const res = validarGruposPares([
        { categoriaId: 1, categoriaNombre: "6.ª", grupo: "A", cantidadEquipos: 7 },
        { categoriaId: 2, categoriaNombre: "Master 45", grupo: "A", cantidadEquipos: 5 },
        { categoriaId: 3, categoriaNombre: "Suma 11", grupo: "A", cantidadEquipos: 0 },
      ]);
      expect(res.ok).toBe(false);
      expect(res.errores).toHaveLength(3);
      expect(res.errores[0]).toContain("impar");
      expect(res.errores[1]).toContain("impar");
      expect(res.errores[2]).toContain("vacío");
    });
  });

  describe("resolverReglaPosicion", () => {
    it("resuelve 1.º vs 2.º en un solo grupo (caso J6 Master 45)", () => {
      const tabla = { A: [10, 20, 30, 40, 50, 60] };
      expect(
        resolverReglaPosicion("POS:A:1", {
          posicionesPorGrupo: tabla,
          gruposCompletos: new Set(["A"]),
        }),
      ).toBe(10);
      expect(
        resolverReglaPosicion("POS:A:6", {
          posicionesPorGrupo: tabla,
          gruposCompletos: new Set(["A"]),
        }),
      ).toBe(60);
    });

    it("no resuelve posición mientras el grupo no esté completo", () => {
      const tabla = { A: [10, 20, 30, 40] };
      expect(
        resolverReglaPosicion("POS:A:1", {
          posicionesPorGrupo: tabla,
          gruposCompletos: new Set(),
        }),
      ).toBeNull();
    });

    it("resuelve cruce entre 2 grupos (1.º G1 vs 2.º G2)", () => {
      const ctx = {
        posicionesPorGrupo: {
          A: [101, 102, 103, 104],
          B: [201, 202, 203, 204],
        },
        gruposCompletos: new Set(["A", "B"]),
      };
      expect(resolverReglaPosicion("POS:A:1", ctx)).toBe(101);
      expect(resolverReglaPosicion("POS:B:2", ctx)).toBe(202);
    });

    it("resuelve ganador y perdedor de semifinales para 3.º y Final", () => {
      const ctx = {
        posicionesPorGrupo: {},
        gruposCompletos: new Set<string>(),
        resultadosPorClave: {
          SEMI1: { ganadorId: 101, perdedorId: 202 },
          SEMI2: { ganadorId: 201, perdedorId: 102 },
        },
      };
      expect(resolverReglaPosicion("GANADOR:SEMI1", ctx)).toBe(101);
      expect(resolverReglaPosicion("GANADOR:SEMI2", ctx)).toBe(201);
      expect(resolverReglaPosicion("PERDEDOR:SEMI1", ctx)).toBe(202);
      expect(resolverReglaPosicion("PERDEDOR:SEMI2", ctx)).toBe(102);
      expect(resolverReglaPosicion("GANADOR:SEMI3", ctx)).toBeNull();
    });
  });
});
