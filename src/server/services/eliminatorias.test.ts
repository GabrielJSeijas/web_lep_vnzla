import { beforeEach, describe, expect, it, vi } from "vitest";

const elimTxMock = vi.hoisted(() => ({
  partido: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    updateMany: vi.fn(),
    create: vi.fn(),
  },
  eventoPartido: {
    create: vi.fn(),
  },
}));

vi.mock("../db", () => ({
  db: {
    $transaction: vi.fn((fn: (tx: typeof elimTxMock) => unknown) => fn(elimTxMock)),
  },
}));

import {
  evaluarEdicionResultadoDAG,
  generarSiguienteRondaEliminatoria,
  reabrirLlaveEliminatoria,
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

  it("sugiere cruces cruzados A/B en CUARTOS y FINAL, y fallback a ranking con 1 grupo", () => {
    const final2 = sugerirLlavesPorGrupos(
      [
        { grupo: "A", equipoIds: [11, 12] },
        { grupo: "B", equipoIds: [21, 22] },
      ],
      "FINAL",
    );
    expect(final2).toEqual({ ok: true, llaves: [{ orden: 1, localId: 11, visitanteId: 21 }] });

    const cuartos2 = sugerirLlavesPorGrupos(
      [
        { grupo: "A", equipoIds: [1, 2, 3, 4] },
        { grupo: "B", equipoIds: [5, 6, 7, 8] },
      ],
      "CUARTOS",
    );
    expect(cuartos2).toEqual({
      ok: true,
      llaves: [
        { orden: 1, localId: 1, visitanteId: 8 },
        { orden: 2, localId: 6, visitanteId: 3 },
        { orden: 3, localId: 5, visitanteId: 4 },
        { orden: 4, localId: 2, visitanteId: 7 },
      ],
    });

    const unGrupo = sugerirLlavesPorGrupos([{ grupo: "A", equipoIds: [10, 20, 30, 40] }], "SEMIFINAL");
    expect(unGrupo).toEqual({
      ok: true,
      llaves: [
        { orden: 1, localId: 10, visitanteId: 40 },
        { orden: 2, localId: 20, visitanteId: 30 },
      ],
    });
  });
});

describe("RF-07 · reabrirLlaveEliminatoria en cascada por serieId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rechaza reapertura sin motivo obligatorio", async () => {
    const res = await reabrirLlaveEliminatoria({
      partidoId: 101,
      actor: { id: 1, usuario: "admin" },
      motivo: "   ",
    });
    expect(res.ok).toBe(false);
    expect(elimTxMock.partido.findUnique).not.toHaveBeenCalled();
  });

  it("archiva todos los duelos por serieId en la cadena DAG y crea v+1 enlazada", async () => {
    const sfD1 = {
      id: 101, edicionId: 1, categoriaId: 2, grupo: "A", serieId: "SF-1", ordenEnSerie: 1, jornada: 1,
      localId: 10, visitanteId: 20, esFinal: false, fase: "ELIMINATORIA", ronda: "SEMIFINAL",
      versionLlave: 1, estadoLlave: "OFICIAL", esVigente: true, siguientePartidoId: 201,
      slotSiguiente: "LOCAL", situacion: "JUGADO", ganadorId: 10,
    };
    const sfD2 = { ...sfD1, id: 102, ordenEnSerie: 2 };
    const finalD1 = {
      ...sfD1, id: 201, serieId: "FINAL-1", esFinal: true, ronda: "FINAL",
      localId: 10, visitanteId: 30, siguientePartidoId: null, slotSiguiente: null, ganadorId: 10,
    };
    const finalD2 = { ...finalD1, id: 202, ordenEnSerie: 2 };

    elimTxMock.partido.findUnique.mockImplementation(async ({ where }: { where: { id: number } }) => {
      if (where.id === 101) return sfD1;
      if (where.id === 201) return finalD1;
      return null;
    });
    elimTxMock.partido.findMany.mockImplementation(async ({ where }: { where: { serieId?: string } }) => {
      if (where.serieId === "SF-1") return [sfD1, sfD2];
      if (where.serieId === "FINAL-1") return [finalD1, finalD2];
      return [];
    });
    let nextId = 500;
    elimTxMock.partido.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: nextId++,
      ...data,
    }));
    elimTxMock.eventoPartido.create.mockResolvedValue({ id: 1 });

    const res = await reabrirLlaveEliminatoria({
      partidoId: 101,
      actor: { id: 1, usuario: "admin" },
      motivo: "Error de carga en D2 de semifinal",
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.archivados).toBe(4);
    expect(res.nuevaVersion).toBe(2);
    expect(elimTxMock.partido.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [101, 102, 201, 202] } },
      data: { estadoLlave: "ARCHIVADA", esVigente: false },
    });
    const tipos = elimTxMock.eventoPartido.create.mock.calls.map(
      (c) => (c[0] as { data: { tipo: string } }).data.tipo,
    );
    expect(tipos).toEqual(["INVALIDACION_CASCADA", "REAPERTURA_LLAVE"]);
  });

  it("generarSiguienteRondaEliminatoria crea la FINAL con 3 duelos y enlaza siguientePartidoId desde SF1 y SF2", async () => {
    elimTxMock.partido.findMany.mockResolvedValue([
      { id: 1, serieId: "SF-1", localId: 10, visitanteId: 20, situacion: "JUGADO", ganadorId: 10, versionLlave: 1, jornada: 1 },
      { id: 2, serieId: "SF-1", localId: 10, visitanteId: 20, situacion: "JUGADO", ganadorId: 10, versionLlave: 1, jornada: 1 },
      { id: 3, serieId: "SF-1", localId: 10, visitanteId: 20, situacion: "PROGRAMADO", ganadorId: null, versionLlave: 1, jornada: 1 },
      { id: 4, serieId: "SF-2", localId: 30, visitanteId: 40, situacion: "JUGADO", ganadorId: 30, versionLlave: 1, jornada: 1 },
      { id: 5, serieId: "SF-2", localId: 30, visitanteId: 40, situacion: "WO", ganadorId: 30, versionLlave: 1, jornada: 1 },
      { id: 6, serieId: "SF-2", localId: 30, visitanteId: 40, situacion: "PROGRAMADO", ganadorId: null, versionLlave: 1, jornada: 1 },
    ]);
    elimTxMock.partido.count.mockResolvedValue(0);
    let nextId = 900;
    elimTxMock.partido.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: nextId++,
      ...data,
    }));
    elimTxMock.eventoPartido.create.mockResolvedValue({ id: 77 });

    const res = await generarSiguienteRondaEliminatoria({
      edicionId: 1,
      categoriaId: 2,
      rondaOrigen: "SEMIFINAL",
      actor: { id: 1, usuario: "admin" },
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.rondaDestino).toBe("FINAL");
    expect(res.partidos).toHaveLength(3);
    expect(elimTxMock.partido.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [1, 2, 3] } },
      data: { siguientePartidoId: 900, slotSiguiente: "LOCAL" },
    });
    expect(elimTxMock.partido.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [4, 5, 6] } },
      data: { siguientePartidoId: 900, slotSiguiente: "VISITANTE" },
    });
  });
});
