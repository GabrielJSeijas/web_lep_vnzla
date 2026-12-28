import { beforeEach, describe, expect, it, vi } from "vitest";
import { puedeEditarResultadoEnEdicion } from "../../services/ediciones-fase";

const txMock = vi.hoisted(() => ({
  edicion: { findUnique: vi.fn(), update: vi.fn() },
  partido: { findMany: vi.fn(), count: vi.fn() },
  equipo: { update: vi.fn() },
  eventoPartido: { create: vi.fn() },
  auditoria: { create: vi.fn() },
}));

const dbMock = vi.hoisted(() => ({
  edicion: { findUnique: vi.fn() },
  partido: { count: vi.fn() },
  equipo: { findMany: vi.fn() },
  $transaction: vi.fn((fn: (tx: typeof txMock) => unknown) => fn(txMock)),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../db", () => ({ db: dbMock }));
vi.mock("../../services/eventos", () => ({ registrarEventoPartido: vi.fn() }));
vi.mock("../../services/auditoria", () => ({ registrar: vi.fn() }));
vi.mock("../jornadas", () => ({ obtenerGrillaPublicada: vi.fn().mockResolvedValue({ estado: "PUBLICADAS" }) }));

import { calcularPodioDesdeEliminatorias, cerrarEdicionAtomico } from "./cierre";

describe("E6 · Cierre de edición, podio y edición post-cierre", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbMock.edicion.findUnique.mockResolvedValue({ ciudad: "Caracas" });
    dbMock.partido.count.mockResolvedValue(0);
    dbMock.equipo.findMany.mockResolvedValue([]);
    txMock.edicion.findUnique.mockResolvedValue({ situacion: "EN_JUEGO" });
    txMock.partido.count.mockResolvedValue(12);
    txMock.partido.findMany.mockResolvedValue([
      { categoriaId: 10, ronda: "FINAL", localId: 1, visitanteId: 2, ganadorId: 1 },
      { categoriaId: 10, ronda: "TERCER_PUESTO", localId: 3, visitanteId: 4, ganadorId: 4 },
    ]);
  });

  it("calcula podio 1.º, 2.º y 3.º desde FINAL y TERCER_PUESTO", () => {
    const puestos = calcularPodioDesdeEliminatorias([
      { categoriaId: 10, ronda: "FINAL", localId: 1, visitanteId: 2, ganadorId: 2 },
      { categoriaId: 10, ronda: "TERCER_PUESTO", localId: 3, visitanteId: 4, ganadorId: 3 },
      { categoriaId: 10, ronda: "SEMIFINAL", localId: 1, visitanteId: 3, ganadorId: 1 },
    ]);
    expect(puestos).toEqual([
      { equipoId: 2, posicionFinal: 1 },
      { equipoId: 1, posicionFinal: 2 },
      { equipoId: 3, posicionFinal: 3 },
      { equipoId: 4, posicionFinal: 4 },
    ]);
  });

  it("bloquea el cierre si quedan partidos pendientes", async () => {
    dbMock.partido.count.mockResolvedValueOnce(2);
    const res = await cerrarEdicionAtomico({
      edicionId: 1,
      actor: { id: 1, usuario: "admin", rol: "ADMIN" },
    });
    expect(res.ok).toBe(false);
    expect(txMock.edicion.update).not.toHaveBeenCalled();
  });

  it("cierra la edición atómicamente, guarda podio y snapshotCierre", async () => {
    const res = await cerrarEdicionAtomico({
      edicionId: 1,
      actor: { id: 1, usuario: "admin", rol: "ADMIN" },
      motivo: "Fin del torneo",
    });
    expect(res).toEqual({ ok: true, podiosActualizados: 4 });
    expect(txMock.equipo.update).toHaveBeenCalledTimes(4);
    expect(txMock.edicion.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: expect.objectContaining({
          situacion: "FINALIZADA",
          cerradaPor: "admin",
          snapshotCierre: expect.objectContaining({ partidosJugados: 12 }),
        }),
      }),
    );
  });

  it("en FINALIZADA solo ADMIN puede editar resultados y solo de SEMIFINAL, TERCER_PUESTO o FINAL", () => {
    expect(puedeEditarResultadoEnEdicion("MESA_TECNICA", "FINALIZADA", "FINAL")).toBe(false);
    expect(puedeEditarResultadoEnEdicion("ADMIN", "FINALIZADA", null)).toBe(false);
    expect(puedeEditarResultadoEnEdicion("ADMIN", "FINALIZADA", "SEMIFINAL")).toBe(true);
    expect(puedeEditarResultadoEnEdicion("ADMIN", "FINALIZADA", "TERCER_PUESTO")).toBe(true);
    expect(puedeEditarResultadoEnEdicion("ADMIN", "FINALIZADA", "FINAL")).toBe(true);
    expect(puedeEditarResultadoEnEdicion("MESA_TECNICA", "EN_JUEGO", null)).toBe(true);
  });
});
