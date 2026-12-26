import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  edicionFindUnique: vi.fn(),
  edicionUpdate: vi.fn(),
  equipoFindMany: vi.fn(),
  equipoUpdate: vi.fn(),
  partidoFindMany: vi.fn(),
  partidoDeleteMany: vi.fn(),
  partidoCreate: vi.fn(),
  partidoUpdate: vi.fn(),
  auditoriaCreate: vi.fn(),
  tx: {
    equipo: { update: vi.fn() },
    partido: {
      findMany: vi.fn(),
      deleteMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    edicion: { update: vi.fn() },
  },
}));

vi.mock("../../db", () => ({
  db: {
    edicion: { findUnique: mocks.edicionFindUnique, update: mocks.edicionUpdate },
    equipo: { findMany: mocks.equipoFindMany, update: mocks.equipoUpdate },
    partido: { findMany: mocks.partidoFindMany },
    $transaction: async (fn: (tx: typeof mocks.tx) => Promise<unknown>) => fn(mocks.tx),
  },
}));

vi.mock("../../services/auditoria", () => ({
  registrar: mocks.auditoriaCreate,
}));

import { publicarArmadoTorneo } from "./index";

describe("armar-torneo adapter (Paso 2)", () => {
  const actorAdmin = { id: 1, usuario: "lep_admin", rol: "ADMIN" as const };
  const actorMesa = { id: 2, usuario: "lep_mesa", rol: "MESA_TECNICA" as const };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.edicionFindUnique.mockResolvedValue({
      id: 10,
      ciudad: "Caracas",
      formato: "CARACAS",
      situacion: "INSCRIPCIONES_ABIERTAS",
      estadoJornadas: "BORRADOR",
    });
    mocks.equipoFindMany.mockResolvedValue([
      { id: 1, categoriaId: 100, grupo: "A", categoria: { nombre: "Master 45" } },
      { id: 2, categoriaId: 100, grupo: "A", categoria: { nombre: "Master 45" } },
      { id: 3, categoriaId: 100, grupo: "A", categoria: { nombre: "Master 45" } },
      { id: 4, categoriaId: 100, grupo: "A", categoria: { nombre: "Master 45" } },
    ]);
    mocks.tx.partido.findMany.mockResolvedValue([]);
    mocks.tx.partido.create.mockImplementation(async ({ data }) => ({ id: 99, ...data }));
  });

  it("rechaza a MESA_TECNICA aunque intente invocar el adaptador", async () => {
    await expect(
      publicarArmadoTorneo(10, { grupos: [], partidos: [] }, actorMesa),
    ).rejects.toThrow(/ADMIN/i);
  });

  it("permite paradas formato INTERIOR (Regiones) además de CARACAS", async () => {
    mocks.edicionFindUnique.mockResolvedValueOnce({
      id: 20,
      ciudad: "Lechería",
      formato: "INTERIOR",
      situacion: "INSCRIPCIONES_ABIERTAS",
      estadoJornadas: "BORRADOR",
    });

    await expect(
      publicarArmadoTorneo(
        20,
        {
          grupos: [
            { equipoId: 1, grupo: "A" },
            { equipoId: 2, grupo: "A" },
            { equipoId: 3, grupo: "A" },
            { equipoId: 4, grupo: "A" },
          ],
          partidos: [],
        },
        actorAdmin,
      ),
    ).resolves.toBeUndefined();
  });

  it("bloquea publicar si un grupo tiene cantidad impar de equipos", async () => {
    mocks.equipoFindMany.mockResolvedValueOnce([
      { id: 1, categoriaId: 100, grupo: "A", categoria: { nombre: "6.ª" } },
      { id: 2, categoriaId: 100, grupo: "A", categoria: { nombre: "6.ª" } },
      { id: 3, categoriaId: 100, grupo: "A", categoria: { nombre: "6.ª" } },
    ]);

    await expect(
      publicarArmadoTorneo(
        10,
        {
          grupos: [
            { equipoId: 1, grupo: "A" },
            { equipoId: 2, grupo: "A" },
            { equipoId: 3, grupo: "A" },
          ],
          partidos: [],
        },
        actorAdmin,
      ),
    ).rejects.toThrow(/impar/i);
    expect(mocks.tx.edicion.update).not.toHaveBeenCalled();
  });

  it("publica correctamente partidos con equipo fijo y con regla por posición sin cancha", async () => {
    await publicarArmadoTorneo(
      10,
      {
        grupos: [
          { equipoId: 1, grupo: "A" },
          { equipoId: 2, grupo: "A" },
          { equipoId: 3, grupo: "A" },
          { equipoId: 4, grupo: "A" },
        ],
        partidos: [
          {
            categoriaId: 100,
            grupo: "A",
            jornada: 1,
            fecha: "2026-09-26",
            hora: "10:30",
            fase: "GRUPOS",
            ronda: null,
            localId: 1,
            visitanteId: 2,
            reglaLocal: null,
            reglaVisitante: null,
            etiqueta: null,
          },
          {
            categoriaId: 100,
            grupo: "A",
            jornada: 2,
            fecha: "2026-10-10",
            hora: "14:00",
            fase: "GRUPOS",
            ronda: null,
            localId: null,
            visitanteId: null,
            reglaLocal: "POS:A:1",
            reglaVisitante: "POS:A:2",
            etiqueta: "1.º vs 2.º",
          },
        ],
      },
      actorAdmin,
    );

    expect(mocks.tx.partido.create).toHaveBeenCalledTimes(2);
    expect(mocks.tx.partido.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          cancha: null,
          reglaLocal: "POS:A:1",
          reglaVisitante: "POS:A:2",
          estadoLlave: "OFICIAL",
          esVigente: true,
        }),
      }),
    );
    expect(mocks.tx.edicion.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 10 },
        data: expect.objectContaining({
          estadoJornadas: "PUBLICADAS",
          jornadasPublicadasPor: "lep_admin",
        }),
      }),
    );
    expect(mocks.auditoriaCreate).toHaveBeenCalled();
  });

  it("bloquea publicar si un equipo se repite en la misma jornada y categoría", async () => {
    await expect(
      publicarArmadoTorneo(
        10,
        {
          grupos: [
            { equipoId: 1, grupo: "A" },
            { equipoId: 2, grupo: "A" },
            { equipoId: 3, grupo: "A" },
            { equipoId: 4, grupo: "A" },
          ],
          partidos: [
            {
              categoriaId: 100,
              grupo: "A",
              jornada: 1,
              fecha: "2026-09-26",
              hora: "10:30",
              fase: "GRUPOS",
              ronda: null,
              localId: 1,
              visitanteId: 2,
              reglaLocal: null,
              reglaVisitante: null,
              etiqueta: null,
            },
            {
              categoriaId: 100,
              grupo: "A",
              jornada: 1,
              fecha: "2026-09-26",
              hora: "14:00",
              fase: "GRUPOS",
              ronda: null,
              localId: 1,
              visitanteId: 3,
              reglaLocal: null,
              reglaVisitante: null,
              etiqueta: null,
            },
          ],
        },
        actorAdmin,
      ),
    ).rejects.toThrow(/repetido|dos partidos/i);
  });
});
