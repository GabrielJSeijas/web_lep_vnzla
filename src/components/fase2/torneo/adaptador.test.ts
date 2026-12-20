import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actionsMock = vi.hoisted(() => ({
  archivarBorradorEliminatoriaAction: vi.fn(),
  asignarBloqueYCanchaAction: vi.fn(),
  generarBorradorEliminatoriaAction: vi.fn(),
  generarBorradorGruposAction: vi.fn(),
  guardarMarcador: vi.fn(),
  publicarGruposAction: vi.fn(),
  reabrirLlaveEliminatoriaAction: vi.fn(),
  restaurarVersionLlaveAction: vi.fn(),
}));

vi.mock("@/server/actions/admin/fase2", () => actionsMock);

import {
  actualizarOverlayParada,
  ejecutarAsignarSerie,
  ejecutarDescartarGruposBloque,
  ejecutarGenerarGruposBloque,
  ejecutarGuardarDuelo,
  ejecutarReabrirLlave,
  leerOverlayParada,
  limpiarOverlayParada,
} from "./adaptador";
import type { SerieTorneo } from "./tipos";

function crearMockStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k: string) => data.get(k) ?? null,
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (k: string) => {
      data.delete(k);
    },
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
  };
}

const makeSerieSintetica = (overrides: Partial<SerieTorneo> = {}): SerieTorneo => ({
  id: "s-sintetica",
  edicionId: 1,
  categoriaId: 10,
  categoriaNombre: "6.ª",
  fase: "GRUPOS",
  grupo: "A",
  jornada: 1,
  ronda: null,
  etiquetaLlave: null,
  siguienteSerieId: null,
  slotSiguiente: null,
  versionLlave: 1,
  estadoLlave: "OFICIAL",
  esVigente: true,
  local: { id: 1, nombre: "Eq 1" },
  visitante: { id: 2, nombre: "Eq 2" },
  bloqueHorarioId: 10,
  fecha: "2027-02-27",
  horaInicio: "10:30",
  horaFin: "14:00",
  cancha: "Cancha 1",
  duelos: [
    {
      id: -101,
      orden: 1,
      horaEstimada: "10:30",
      situacion: "PROGRAMADO",
      ganadorId: null,
      sets: [],
      jugadoresLocalIds: [],
      jugadoresVisitanteIds: [],
    },
    {
      id: -102,
      orden: 2,
      horaEstimada: "11:40",
      situacion: "PROGRAMADO",
      ganadorId: null,
      sets: [],
      jugadoresLocalIds: [],
      jugadoresVisitanteIds: [],
    },
    {
      id: -103,
      orden: 3,
      horaEstimada: "12:50",
      situacion: "PROGRAMADO",
      ganadorId: null,
      sets: [],
      jugadoresLocalIds: [],
      jugadoresVisitanteIds: [],
    },
  ],
  estadoConflicto: "NINGUNO",
  ...overrides,
});

describe("adaptador · aislamiento por edicionId, descarte y resguardo IDs sintéticos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const sessionStorage = crearMockStorage();
    vi.stubGlobal("window", { sessionStorage });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("aísla completamente el overlay de sessionStorage entre edicionId=1 y edicionId=2", () => {
    actualizarOverlayParada(1, (prev) => ({
      ...prev,
      tickets: [
        {
          id: "t1",
          edicionId: 1,
          categoriaId: 10,
          serieId: null,
          tipo: "CREACION_CRUCE",
          mensaje: "Solo parada 1",
          motivo: "Prueba",
          creadoEn: new Date().toISOString(),
          usuario: "admin",
        },
      ],
    }));

    const ov1 = leerOverlayParada(1);
    const ov2 = leerOverlayParada(2);
    expect(ov1.tickets).toHaveLength(1);
    expect(ov2.tickets).toHaveLength(0);

    limpiarOverlayParada(1);
    expect(leerOverlayParada(1).tickets).toHaveLength(0);
    expect(leerOverlayParada(2).edicionId).toBe(2);
  });

  it("persiste categoriasDescartadas al descartar borrador y las limpia al generar uno nuevo", async () => {
    actionsMock.generarBorradorGruposAction.mockResolvedValue({
      ok: true,
      mensaje: "Borrador creado",
    });

    const desc = await ejecutarDescartarGruposBloque({
      edicionId: 1,
      categoriaIds: [10, 20],
      motivo: "Rehacer sorteo",
      usuario: "admin",
    });
    expect(desc.ok).toBe(true);
    expect(leerOverlayParada(1).categoriasDescartadas).toEqual([10, 20]);
    expect(leerOverlayParada(2).categoriasDescartadas).toEqual([]);

    const gen = await ejecutarGenerarGruposBloque({
      edicionId: 1,
      configuraciones: [
        {
          categoriaId: 10,
          categoriaNombre: "6.ª",
          incluir: true,
          equiposAprobados: 4,
          numGrupos: 1,
          jornadas: 3,
        },
      ],
      equiposPorCategoria: {
        10: [
          { id: 1, nombre: "A" },
          { id: 2, nombre: "B" },
          { id: 3, nombre: "C" },
          { id: 4, nombre: "D" },
        ],
      },
      usuario: "admin",
    });
    expect(gen.ok).toBe(true);
    // Solo se limpia la categoría regenerada (10); 20 sigue descartada.
    expect(leerOverlayParada(1).categoriasDescartadas).toEqual([20]);
  });

  it("nunca envía IDs sintéticos negativos (< 0) a las Server Actions reales", async () => {
    const serie = makeSerieSintetica();

    const rDuelo = await ejecutarGuardarDuelo({
      edicionId: 1,
      serie,
      duelo: serie.duelos[1], // id = -102
      situacion: "JUGADO",
      sets: [
        { local: 6, visitante: 4 },
        { local: 6, visitante: 3 },
      ],
      ganadorId: 1,
      jugadoresLocalIds: [],
      jugadoresVisitanteIds: [],
      sinAlineacion: true,
      usuario: "admin",
    });
    expect(rDuelo.ok).toBe(true);
    expect(actionsMock.guardarMarcador).not.toHaveBeenCalled();

    const rAsig = await ejecutarAsignarSerie({
      edicionId: 1,
      serie,
      bloqueHorarioId: 10,
      fecha: "2027-02-27",
      horaInicio: "10:30",
      horaFin: "14:00",
      cancha: "Cancha 2",
      tieneConflicto: false,
      usuario: "admin",
    });
    expect(rAsig.ok).toBe(true);
    expect(actionsMock.asignarBloqueYCanchaAction).not.toHaveBeenCalled();

    const rReabrir = await ejecutarReabrirLlave({
      edicionId: 1,
      categoriaId: 10,
      serieId: serie.id,
      partidoD1Id: -101,
      motivo: "Prueba cascada sintética",
      seriesNuevas: [serie],
      usuario: "admin",
    });
    expect(rReabrir.ok).toBe(true);
    expect(actionsMock.reabrirLlaveEliminatoriaAction).not.toHaveBeenCalled();
  });
});
