import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  equipoFindMany: vi.fn(),
  partidoFindMany: vi.fn(),
  partidoUpdate: vi.fn(),
}));

vi.mock("../../db", () => ({
  db: {
    equipo: { findMany: mocks.equipoFindMany },
    partido: { findMany: mocks.partidoFindMany, update: mocks.partidoUpdate },
  },
}));

import { resolverReglasPorPosicion } from "./resolver";

describe("resolverReglasPorPosicion (Paso 6)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("resuelve J6 (1.º vs 2.º, 3.º vs 4.º, 5.º vs 6.º) al terminar J1–J5 en grupo de 6", async () => {
    mocks.equipoFindMany.mockResolvedValue([
      { id: 1, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "Eq1", marca: null } },
      { id: 2, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "Eq2", marca: null } },
      { id: 3, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "Eq3", marca: null } },
      { id: 4, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "Eq4", marca: null } },
      { id: 5, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "Eq5", marca: null } },
      { id: 6, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "Eq6", marca: null } },
    ]);

    mocks.partidoFindMany.mockResolvedValue([
      // Resultados previos J1-J5 (solo algunos representativos para ordenar 1>2>3>4>5>6)
      {
        id: 1, grupo: "A", jornada: 1, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "S1", localId: 1, visitanteId: 6, ganadorId: 1, situacion: "JUGADO",
        reglaLocal: null, reglaVisitante: null,
        sets: [{ juegosLocal: 6, juegosVisitante: 0 }, { juegosLocal: 6, juegosVisitante: 0 }],
      },
      {
        id: 2, grupo: "A", jornada: 1, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "S2", localId: 2, visitanteId: 5, ganadorId: 2, situacion: "JUGADO",
        reglaLocal: null, reglaVisitante: null,
        sets: [{ juegosLocal: 6, juegosVisitante: 2 }, { juegosLocal: 6, juegosVisitante: 2 }],
      },
      {
        id: 3, grupo: "A", jornada: 1, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "S3", localId: 3, visitanteId: 4, ganadorId: 3, situacion: "JUGADO",
        reglaLocal: null, reglaVisitante: null,
        sets: [{ juegosLocal: 6, juegosVisitante: 4 }, { juegosLocal: 6, juegosVisitante: 4 }],
      },
      // Jornada 6 por posición
      {
        id: 10, grupo: "A", jornada: 6, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "J6-1", localId: null, visitanteId: null, ganadorId: null, situacion: "PROGRAMADO",
        reglaLocal: "POS:A:1", reglaVisitante: "POS:A:2", sets: [],
      },
      {
        id: 11, grupo: "A", jornada: 6, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "J6-2", localId: null, visitanteId: null, ganadorId: null, situacion: "PROGRAMADO",
        reglaLocal: "POS:A:3", reglaVisitante: "POS:A:4", sets: [],
      },
      {
        id: 12, grupo: "A", jornada: 6, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "J6-3", localId: null, visitanteId: null, ganadorId: null, situacion: "PROGRAMADO",
        reglaLocal: "POS:A:5", reglaVisitante: "POS:A:6", sets: [],
      },
    ]);

    const actualizados = await resolverReglasPorPosicion(10, 100);
    expect(actualizados).toBe(3);
    expect(mocks.partidoUpdate).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { localId: 1, visitanteId: 2 },
    });
    expect(mocks.partidoUpdate).toHaveBeenCalledWith({
      where: { id: 11 },
      data: { localId: 3, visitanteId: 4 },
    });
    expect(mocks.partidoUpdate).toHaveBeenCalledWith({
      where: { id: 12 },
      data: { localId: 5, visitanteId: 6 },
    });
  });

  it("no resuelve J6 si todavía queda un partido de J1–J5 en PROGRAMADO", async () => {
    mocks.equipoFindMany.mockResolvedValue([
      { id: 1, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "Eq1", marca: null } },
      { id: 2, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "Eq2", marca: null } },
    ]);
    mocks.partidoFindMany.mockResolvedValue([
      {
        id: 1, grupo: "A", jornada: 1, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "S1", localId: 1, visitanteId: 2, ganadorId: null, situacion: "PROGRAMADO",
        reglaLocal: null, reglaVisitante: null, sets: [],
      },
      {
        id: 10, grupo: "A", jornada: 6, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "J6-1", localId: null, visitanteId: null, ganadorId: null, situacion: "PROGRAMADO",
        reglaLocal: "POS:A:1", reglaVisitante: "POS:A:2", sets: [],
      },
    ]);

    const actualizados = await resolverReglasPorPosicion(10, 100);
    expect(actualizados).toBe(0);
    expect(mocks.partidoUpdate).not.toHaveBeenCalled();
  });

  it("resuelve semis cruzadas (2 grupos) y 3.º/Final desde ganadores y perdedores", async () => {
    mocks.equipoFindMany.mockResolvedValue([
      { id: 11, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "A1", marca: null } },
      { id: 12, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "A2", marca: null } },
      { id: 21, grupo: "B", situacion: "APROBADO", sufijo: "", empresa: { nombre: "B1", marca: null } },
      { id: 22, grupo: "B", situacion: "APROBADO", sufijo: "", empresa: { nombre: "B2", marca: null } },
    ]);
    mocks.partidoFindMany.mockResolvedValue([
      {
        id: 1, grupo: "A", jornada: 1, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "A1", localId: 11, visitanteId: 12, ganadorId: 11, situacion: "JUGADO",
        reglaLocal: null, reglaVisitante: null, sets: [{ juegosLocal: 6, juegosVisitante: 1 }],
      },
      {
        id: 2, grupo: "B", jornada: 1, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "B1", localId: 21, visitanteId: 22, ganadorId: 21, situacion: "JUGADO",
        reglaLocal: null, reglaVisitante: null, sets: [{ juegosLocal: 6, juegosVisitante: 2 }],
      },
      {
        id: 20, grupo: "A", jornada: 7, fase: "ELIMINATORIA", ronda: "SEMIFINAL", ordenEnSerie: 1,
        serieId: "SEMI1", localId: 11, visitanteId: 22, ganadorId: 11, situacion: "JUGADO",
        reglaLocal: "POS:A:1", reglaVisitante: "POS:B:2", sets: [{ juegosLocal: 6, juegosVisitante: 3 }],
      },
      {
        id: 21, grupo: "A", jornada: 7, fase: "ELIMINATORIA", ronda: "SEMIFINAL", ordenEnSerie: 2,
        serieId: "SEMI2", localId: 21, visitanteId: 12, ganadorId: 12, situacion: "JUGADO",
        reglaLocal: "POS:B:1", reglaVisitante: "POS:A:2", sets: [{ juegosLocal: 4, juegosVisitante: 6 }],
      },
      {
        id: 22, grupo: "A", jornada: 7, fase: "ELIMINATORIA", ronda: "TERCER_PUESTO", ordenEnSerie: 1,
        serieId: "3RO", localId: null, visitanteId: null, ganadorId: null, situacion: "PROGRAMADO",
        reglaLocal: "PERDEDOR:SEMI1", reglaVisitante: "PERDEDOR:SEMI2", sets: [],
      },
      {
        id: 23, grupo: "A", jornada: 7, fase: "ELIMINATORIA", ronda: "FINAL", ordenEnSerie: 1,
        serieId: "FINAL", localId: null, visitanteId: null, ganadorId: null, situacion: "PROGRAMADO",
        reglaLocal: "GANADOR:SEMI1", reglaVisitante: "GANADOR:SEMI2", sets: [],
      },
    ]);

    const actualizados = await resolverReglasPorPosicion(10, 100);
    expect(actualizados).toBe(2);
    expect(mocks.partidoUpdate).toHaveBeenCalledWith({
      where: { id: 22 },
      data: { localId: 22, visitanteId: 21 },
    });
    expect(mocks.partidoUpdate).toHaveBeenCalledWith({
      where: { id: 23 },
      data: { localId: 11, visitanteId: 12 },
    });
  });

  it("no sobrescribe partidos ya jugados aunque tengan regla", async () => {
    mocks.equipoFindMany.mockResolvedValue([
      { id: 1, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "Eq1", marca: null } },
      { id: 2, grupo: "A", situacion: "APROBADO", sufijo: "", empresa: { nombre: "Eq2", marca: null } },
    ]);
    mocks.partidoFindMany.mockResolvedValue([
      {
        id: 1, grupo: "A", jornada: 1, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "S1", localId: 1, visitanteId: 2, ganadorId: 1, situacion: "JUGADO",
        reglaLocal: null, reglaVisitante: null, sets: [{ juegosLocal: 6, juegosVisitante: 1 }],
      },
      {
        id: 10, grupo: "A", jornada: 2, fase: "GRUPOS", ronda: null, ordenEnSerie: 1,
        serieId: "S2", localId: 2, visitanteId: 1, ganadorId: 2, situacion: "JUGADO",
        reglaLocal: "POS:A:1", reglaVisitante: "POS:A:2", sets: [{ juegosLocal: 6, juegosVisitante: 4 }],
      },
    ]);

    const actualizados = await resolverReglasPorPosicion(10, 100);
    expect(actualizados).toBe(0);
    expect(mocks.partidoUpdate).not.toHaveBeenCalled();
  });
});
