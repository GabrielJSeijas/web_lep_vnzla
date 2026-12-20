import { beforeEach, describe, expect, it, vi } from "vitest";

const txMock = vi.hoisted(() => ({
  partido: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  bloqueHorario: {
    findUnique: vi.fn(),
  },
  eventoPartido: {
    create: vi.fn(),
  },
}));

vi.mock("../db", () => ({
  db: {
    $transaction: vi.fn((fn: (tx: typeof txMock) => unknown) => fn(txMock)),
  },
}));

import {
  asignarBloqueYCancha,
  calcularHorasSerie,
  detectarConflictoHorario,
  detectarConflictoSerie,
  planificarAsignacionBloques,
  planificarAsignacionSeries,
  type OcupacionPartido,
} from "./bloques-horarios";

describe("RF-03 · Motor de bloques horarios y anti-choques", () => {
  const existentes: OcupacionPartido[] = [
    { id: 1, bloqueHorarioId: 10, cancha: "Cancha 1", localId: 100, visitanteId: 101, esVigente: true },
    { id: 2, bloqueHorarioId: 10, cancha: "Cancha 2", localId: 102, visitanteId: 103, esVigente: false }, // archivado
  ];

  it("rechaza cancha + bloque duplicado", () => {
    const c = detectarConflictoHorario(
      { id: 9, localId: 200, visitanteId: 201 },
      10,
      "cancha 1",
      existentes,
    );
    expect(c?.tipo).toBe("CANCHA_OCUPADA");
  });

  it("rechaza equipo + bloque duplicado en otra cancha", () => {
    const c = detectarConflictoHorario(
      { id: 9, localId: 100, visitanteId: 201 },
      10,
      "Cancha 3",
      existentes,
    );
    expect(c?.tipo).toBe("EQUIPO_OCUPADO");
  });

  it("ignora partidos archivados (esVigente = false)", () => {
    const c = detectarConflictoHorario(
      { id: 9, localId: 102, visitanteId: 201 },
      10,
      "Cancha 2",
      existentes,
    );
    expect(c).toBeNull();
  });

  it("planifica partidos automáticamente sin choques respetando partidosPorBloque", () => {
    const partidos = [
      { id: 1, jornada: 1, localId: 1, visitanteId: 2 },
      { id: 2, jornada: 1, localId: 3, visitanteId: 4 },
      { id: 3, jornada: 1, localId: 1, visitanteId: 3 }, // equipo 1 y 3 ya jugaron en bloque 1
    ];
    const bloques = [
      { id: 1, jornada: 1, partidosPorBloque: 2, orden: 1 },
      { id: 2, jornada: 1, partidosPorBloque: 2, orden: 2 },
    ];
    const res = planificarAsignacionBloques(partidos, bloques, ["C1", "C2"]);
    expect(res.sinAsignar).toEqual([]);
    expect(res.asignaciones).toHaveLength(3);
    // Partido 3 debe caer en el bloque 2 para no chocar con equipos 1 ni 3
    expect(res.asignaciones.find((a) => a.partidoId === 3)?.bloqueHorarioId).toBe(2);
  });

  it("calcula horas escalonadas para D1/D2/D3 dentro de una serie", () => {
    expect(calcularHorasSerie("10:30", 70, 1)).toBe("10:30");
    expect(calcularHorasSerie("10:30", 70, 2)).toBe("11:40");
    expect(calcularHorasSerie("10:30", 70, 3)).toBe("12:50");
  });

  it("ignora duelos hermanos de la misma serie al detectar conflictos", () => {
    const conSerie: OcupacionPartido[] = [
      { id: 101, serieId: "s1", bloqueHorarioId: 10, cancha: "Cancha 1", localId: 1, visitanteId: 2, esVigente: true },
    ];
    expect(
      detectarConflictoSerie({ id: 102, serieId: "s1", localId: 1, visitanteId: 2 }, 10, "Cancha 1", conSerie),
    ).toBeNull();
    expect(
      detectarConflictoSerie({ id: 201, serieId: "s2", localId: 3, visitanteId: 4 }, 10, "Cancha 1", conSerie)?.tipo,
    ).toBe("CANCHA_OCUPADA");
  });

  it("planifica series completas compartiendo bloque y cancha con horas escalonadas", () => {
    const series = [
      {
        serieId: "s1",
        jornada: 1,
        localId: 1,
        visitanteId: 2,
        duelos: [
          { id: 11, ordenEnSerie: 1 },
          { id: 12, ordenEnSerie: 2 },
          { id: 13, ordenEnSerie: 3 },
        ],
      },
      {
        serieId: "s2",
        jornada: 1,
        localId: 3,
        visitanteId: 4,
        duelos: [
          { id: 21, ordenEnSerie: 1 },
          { id: 22, ordenEnSerie: 2 },
          { id: 23, ordenEnSerie: 3 },
        ],
      },
    ];
    const bloques = [{ id: 1, jornada: 1, partidosPorBloque: 2, orden: 1 }];
    const horasPorBloque = new Map([[1, "10:30"]]);
    const res = planificarAsignacionSeries(series, bloques, ["Cancha 1", "Cancha 2"], [], {
      horasPorBloque,
      duracionPartidoMin: 70,
    });
    expect(res.sinAsignar).toEqual([]);
    expect(res.asignaciones).toHaveLength(2);
    expect(res.asignaciones[0].cancha).toBe("Cancha 1");
    expect(res.asignaciones[1].cancha).toBe("Cancha 2");
    expect(res.asignaciones[0].duelos.map((d) => d.hora)).toEqual(["10:30", "11:40", "12:50"]);
  });
});

describe("RF-03 · asignarBloqueYCancha (conflictos, excepción y desasignación)", () => {
  const actor = { id: 1, usuario: "admin" };

  beforeEach(() => {
    vi.clearAllMocks();
    txMock.partido.findUnique.mockImplementation(async ({ where }: { where: { id: number } }) => {
      if (where.id === 11) {
        return {
          id: 11,
          edicionId: 1,
          categoriaId: 2,
          serieId: "S-1",
          ordenEnSerie: 1,
          localId: 1,
          visitanteId: 2,
          bloqueHorarioId: 10,
          cancha: "Cancha 1",
          fecha: new Date("2027-02-23T00:00:00.000Z"),
          hora: "10:30",
          estadoConflicto: "CONFLICTO_PENDIENTE",
          versionLlave: 1,
          esVigente: true,
        };
      }
      return null;
    });
    txMock.partido.findMany.mockImplementation(async ({ where }: { where: Record<string, unknown> }) => {
      if (where.serieId === "S-1") {
        return [
          { id: 11, ordenEnSerie: 1 },
          { id: 12, ordenEnSerie: 2 },
          { id: 13, ordenEnSerie: 3 },
        ];
      }
      return [
        {
          id: 21,
          serieId: "S-2",
          bloqueHorarioId: 10,
          cancha: "Cancha 1",
          localId: 3,
          visitanteId: 4,
          esVigente: true,
        },
      ];
    });
    txMock.bloqueHorario.findUnique.mockResolvedValue({
      id: 10,
      edicionId: 1,
      fecha: new Date("2027-02-23T00:00:00.000Z"),
      horaInicio: "10:30",
      horaFin: "14:00",
    });
    txMock.eventoPartido.create.mockResolvedValue({ id: 99 });
  });

  it("tolera solapamiento sin motivo inmediato guardando CONFLICTO_PENDIENTE", async () => {
    const res = await asignarBloqueYCancha({
      partidoId: 11,
      bloqueHorarioId: 10,
      cancha: "Cancha 1",
      actor,
      permitirConflictoPendiente: true,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.estadoConflicto).toBe("CONFLICTO_PENDIENTE");
    expect(txMock.partido.update).toHaveBeenCalledTimes(3);
    expect(txMock.partido.update).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { id: 11 },
        data: expect.objectContaining({ hora: "10:30", estadoConflicto: "CONFLICTO_PENDIENTE" }),
      }),
    );
    expect(txMock.partido.update).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        where: { id: 13 },
        data: expect.objectContaining({ hora: "12:50", estadoConflicto: "CONFLICTO_PENDIENTE" }),
      }),
    );
  });

  it("exige motivo obligatorio para EXCEPCION_CONFIRMADA y lo registra al confirmarse", async () => {
    const sinMotivo = await asignarBloqueYCancha({
      partidoId: 11,
      bloqueHorarioId: 10,
      cancha: "Cancha 1",
      actor,
      permitirExcepcion: true,
      motivo: "   ",
    });
    expect(sinMotivo.ok).toBe(false);
    expect(txMock.partido.update).not.toHaveBeenCalled();

    const conMotivo = await asignarBloqueYCancha({
      partidoId: 11,
      bloqueHorarioId: 10,
      cancha: "Cancha 1",
      actor,
      permitirExcepcion: true,
      motivo: "Lluvia obligó a reubicar en la misma franja",
    });
    expect(conMotivo.ok).toBe(true);
    if (!conMotivo.ok) return;
    expect(conMotivo.estadoConflicto).toBe("EXCEPCION_CONFIRMADA");
    expect(conMotivo.tipoEvento).toBe("EXCEPCION_CONFLICTO");
    expect(txMock.eventoPartido.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tipo: "EXCEPCION_CONFLICTO",
          motivo: "Lluvia obligó a reubicar en la misma franja",
        }),
      }),
    );
  });

  it("desasigna la serie completa dejando bloqueHorarioId, cancha y estadoConflicto en null", async () => {
    const res = await asignarBloqueYCancha({
      partidoId: 11,
      bloqueHorarioId: null,
      cancha: null,
      actor,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.estadoConflicto).toBeNull();
    expect(txMock.partido.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [11, 12, 13] } },
      data: {
        bloqueHorarioId: null,
        cancha: null,
        fecha: null,
        hora: null,
        estadoConflicto: null,
      },
    });
  });
});
