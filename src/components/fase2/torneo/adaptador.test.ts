import { describe, expect, it, vi } from "vitest";
import type { BloqueHorario, PartidoFase2, TableroFase2 } from "@/lib/fase2/tipos";

vi.mock("@/server/actions/admin/fase2", () => ({
  archivarBorradorEliminatoriaAction: vi.fn(),
  asignarBloqueYCanchaAction: vi.fn(),
  descartarBorrador: vi.fn(),
  descartarGruposBloqueAction: vi.fn(),
  generarBorradorEliminatoriaAction: vi.fn(),
  generarBorradorGruposBloqueAction: vi.fn(),
  guardarMarcador: vi.fn(),
  planificarGrillaAction: vi.fn(),
  publicarEliminatoria: vi.fn(),
  publicarGruposBloqueAction: vi.fn(),
  reabrirLlaveEliminatoriaAction: vi.fn(),
  reasignarCruceBorradorMismaJornadaAction: vi.fn(),
  recalcularGruposAfectadosAction: vi.fn(),
  registrarJugadorExpressAction: vi.fn(),
  restaurarVersionLlaveAction: vi.fn(),
}));

import { construirSeriesDesdeTablero } from "./adaptador";

function mkPartido(overrides: Partial<PartidoFase2>): PartidoFase2 {
  return {
    id: 1,
    edicionId: 1,
    categoriaId: 10,
    grupo: "B",
    serieId: "g:1:10:B:j1:100-101",
    ordenEnSerie: 1,
    fase: "GRUPOS",
    ronda: null,
    jornada: 1,
    versionLlave: 1,
    estadoLlave: "OFICIAL",
    esVigente: true,
    siguientePartidoId: null,
    slotSiguiente: null,
    bloqueHorarioId: 50,
    estadoConflicto: "CONFLICTO_PENDIENTE",
    excepcionMotivo: null,
    fecha: new Date("2027-02-23T00:00:00.000Z"),
    hora: "10:30",
    cancha: "Cancha 2",
    situacion: "PROGRAMADO",
    local: { id: 100, nombre: "Alfa" },
    visitante: { id: 101, nombre: "Beta" },
    ganadorId: null,
    sets: [],
    jugadoresLocalIds: [],
    jugadoresVisitanteIds: [],
    ...overrides,
  };
}

describe("adaptador · proyección real desde PostgreSQL (sin sessionStorage)", () => {
  const bloques: BloqueHorario[] = [
    {
      id: 50,
      edicionId: 1,
      sedeId: 1,
      sedeNombre: "La Marina",
      jornada: 1,
      fecha: new Date("2027-02-23T00:00:00.000Z"),
      horaInicio: "10:30",
      horaFin: "14:00",
      partidosPorBloque: 4,
      orden: 1,
    },
  ];

  it("agrupa D1/D2/D3 por serieId real conservando grupo, alineaciones y conflicto", () => {
    const tablero: TableroFase2 = {
      situacionEdicion: "EN_JUEGO",
      categoria: { id: 10, nombre: "6.ª" },
      equipos: [
        { id: 100, nombre: "Alfa", grupo: "B" },
        { id: 101, nombre: "Beta", grupo: "B" },
      ],
      partidos: [
        mkPartido({
          id: 11,
          ordenEnSerie: 1,
          hora: "10:30",
          situacion: "JUGADO",
          ganadorId: 100,
          sets: [
            { local: 6, visitante: 4 },
            { local: 6, visitante: 3 },
          ],
          jugadoresLocalIds: [1, 2],
          jugadoresVisitanteIds: [3, 4],
        }),
        mkPartido({ id: 12, ordenEnSerie: 2, hora: "11:40" }),
        mkPartido({ id: 13, ordenEnSerie: 3, hora: "12:50" }),
      ],
      versiones: [],
    };

    const series = construirSeriesDesdeTablero({ edicionId: 1, tablero, bloques });
    expect(series).toHaveLength(1);
    expect(series[0].id).toBe("g:1:10:B:j1:100-101");
    expect(series[0].grupo).toBe("B");
    expect(series[0].estadoConflicto).toBe("CONFLICTO_PENDIENTE");
    expect(series[0].duelos.map((d) => d.id)).toEqual([11, 12, 13]);
    expect(series[0].duelos.every((d) => d.id > 0)).toBe(true);
    expect(series[0].duelos[0].jugadoresLocalIds).toEqual([1, 2]);
    expect(series[0].duelos[0].sinAlineacion).toBe(false);
  });

  it("enlaza siguienteSerieId y filtra por versionEliminatoria en 5D", () => {
    const tablero: TableroFase2 = {
      situacionEdicion: "EN_JUEGO",
      categoria: { id: 10, nombre: "6.ª" },
      equipos: [
        { id: 1, nombre: "A" },
        { id: 2, nombre: "B" },
      ],
      partidos: [
        mkPartido({
          id: 201,
          fase: "ELIMINATORIA",
          ronda: "SEMIFINAL",
          serieId: "e:1:10:SF1:j1:1-2",
          siguientePartidoId: 301,
          slotSiguiente: "LOCAL",
          versionLlave: 2,
          esVigente: true,
        }),
        mkPartido({
          id: 301,
          fase: "ELIMINATORIA",
          ronda: "FINAL",
          serieId: "e:1:10:FINAL:j2:1-2",
          versionLlave: 2,
          esVigente: true,
        }),
        mkPartido({
          id: 101,
          fase: "ELIMINATORIA",
          ronda: "FINAL",
          serieId: "e:1:10:FINAL:j2:1-2:v1",
          versionLlave: 1,
          estadoLlave: "ARCHIVADA",
          esVigente: false,
        }),
      ],
      versiones: [],
    };

    const vigentes = construirSeriesDesdeTablero({ edicionId: 1, tablero, bloques });
    expect(vigentes).toHaveLength(2);
    expect(vigentes.find((s) => s.ronda === "SEMIFINAL")?.siguienteSerieId).toBe(
      "e:1:10:FINAL:j2:1-2",
    );

    const v1 = construirSeriesDesdeTablero({
      edicionId: 1,
      tablero,
      bloques,
      versionEliminatoria: 1,
    });
    expect(v1).toHaveLength(1);
    expect(v1[0].estadoLlave).toBe("ARCHIVADA");
  });
});
