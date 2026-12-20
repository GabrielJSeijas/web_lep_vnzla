import { describe, expect, it } from "vitest";
import {
  evaluarEdicionResultadoDAG,
  resumirSerieEliminatoria,
  sugerirLlavesPorGrupos,
  sugerirLlavesPorRanking,
  validarEquiposSinDuplicados,
} from "./eliminatorias";

describe("RF-05 / RF-06 · Sugerencia y validación de llaves eliminatorias", () => {
  it("sugiere cruces 1º vs 4º y 2º vs 3º en SEMIFINAL", () => {
    const res = sugerirLlavesPorRanking([10, 20, 30, 40], "SEMIFINAL");
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.llaves).toEqual([
      { orden: 1, localId: 10, visitanteId: 40 },
      { orden: 2, localId: 20, visitanteId: 30 },
    ]);
  });

  it("rechaza si no hay suficientes equipos en el ranking", () => {
    const res = sugerirLlavesPorRanking([10, 20], "SEMIFINAL");
    expect(res.ok).toBe(false);
  });

  it("detecta equipos duplicados o enfrentándose a sí mismos", () => {
    expect(
      validarEquiposSinDuplicados([
        { localId: 1, visitanteId: 2 },
        { localId: 2, visitanteId: 3 },
      ]).ok,
    ).toBe(false);

    expect(
      validarEquiposSinDuplicados([{ localId: 5, visitanteId: 5 }]).ok,
    ).toBe(false);

    expect(
      validarEquiposSinDuplicados([
        { localId: 1, visitanteId: 4 },
        { localId: 2, visitanteId: 3 },
      ]).ok,
    ).toBe(true);
  });
});

describe("RF-07 · Reglas puras del DAG de eliminatorias", () => {
  it("permite editar marcador sin tocar rondas siguientes si no cambia el ganador", () => {
    const d = evaluarEdicionResultadoDAG({
      ganadorAnteriorId: 10,
      ganadorNuevoId: 10,
      hijo: { situacion: "JUGADO" },
    });
    expect(d.accion).toBe("PERMITIR_DIRECTO");
  });

  it("exige reapertura explícita si cambia el ganador y el partido hijo ya se jugó", () => {
    const d = evaluarEdicionResultadoDAG({
      ganadorAnteriorId: 10,
      ganadorNuevoId: 20,
      hijo: { situacion: "JUGADO" },
    });
    expect(d.accion).toBe("EXIGIR_REAPERTURA");

    const dWO = evaluarEdicionResultadoDAG({
      ganadorAnteriorId: 10,
      ganadorNuevoId: 20,
      hijo: { situacion: "WO" },
    });
    expect(dWO.accion).toBe("EXIGIR_REAPERTURA");
  });

  it("permite cambiar el ganador directo si el hijo sigue PROGRAMADO", () => {
    const d = evaluarEdicionResultadoDAG({
      ganadorAnteriorId: 10,
      ganadorNuevoId: 20,
      hijo: { situacion: "PROGRAMADO" },
    });
    expect(d.accion).toBe("PERMITIR_DIRECTO");
  });

  it("resuelve una llave al ganar 2 de 3 (2-0) dejando D3 opcional", () => {
    const r = resumirSerieEliminatoria(
      [
        { situacion: "JUGADO", ganadorId: 10 },
        { situacion: "WO", ganadorId: 10 },
        { situacion: "PROGRAMADO", ganadorId: null },
      ],
      10,
      20,
    );
    expect(r).toEqual({
      victoriasLocal: 2,
      victoriasVisitante: 0,
      ganadorId: 10,
      resuelta: true,
      d3Opcional: true,
    });
  });

  it("sugiere cruces cruzados A/B cuando hay 2 grupos", () => {
    const res = sugerirLlavesPorGrupos(
      [
        { grupo: "B", equipoIds: [21, 22] },
        { grupo: "A", equipoIds: [11, 12] },
      ],
      "SEMIFINAL",
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.llaves).toEqual([
      { orden: 1, localId: 11, visitanteId: 22 },
      { orden: 2, localId: 21, visitanteId: 12 },
    ]);
  });
});
