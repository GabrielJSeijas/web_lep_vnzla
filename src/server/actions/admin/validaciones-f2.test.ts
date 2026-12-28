import { beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  equipo: {
    findUnique: vi.fn(),
  },
  jugador: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  preinscripcion: {
    findUnique: vi.fn(),
  },
  edicion: {
    findUnique: vi.fn(),
  },
  configuracionWeb: {
    findUnique: vi.fn(),
  },
  empresa: {
    findMany: vi.fn(),
  },
  categoria: {
    findMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("../../db", () => ({
  db: mockDb,
}));

vi.mock("../../auth/guardas", () => ({
  AccesoDenegado: class AccesoDenegado extends Error {},
  requireRol: vi.fn(async () => ({ id: 1, usuario: "admin", rol: "ADMIN" })),
}));

vi.mock("../../adapters/panel/almacen-prueba", () => ({
  hayPruebas: () => false,
  almacenPrueba: () => {
    throw new Error("no usado");
  },
  sembrarPendientes: () => {},
}));

import { retirarEquipo } from "./equipos";
import { aprobarPreinscripcionConRevisionYCredenciales } from "./preinscripciones";
import { cambiarEstadoJugador } from "../../adapters/panel/equipos";

describe("validaciones críticas F2.1 (retiro y mínimo de jugadores)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retirarEquipo exige motivo obligatorio antes de consultar o modificar la BD", async () => {
    const res = await retirarEquipo(15, "   ");
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errores?.motivo).toBeTruthy();
    expect(mockDb.equipo.findUnique).not.toHaveBeenCalled();
    expect(mockDb.$transaction).not.toHaveBeenCalled();
  });

  it("aprobarPreinscripcionConRevisionYCredenciales pide confirmación si no alcanza minJugadoresParaAprobar y deja pasar si se confirma", async () => {
    mockDb.preinscripcion.findUnique.mockResolvedValue({
      id: 7,
      edicionId: 1,
      empresa: "Acme",
      marca: null,
      sector: "Tecnología",
      categorias: ["6A"],
      contacto: "Ana",
      whatsapp: "+584140000000",
      correo: "ana@acme.com",
      situacion: "RECIBIDA",
      jugadores: [],
    });
    mockDb.edicion.findUnique.mockResolvedValue({ situacion: "INSCRIPCIONES_ABIERTAS" });
    mockDb.configuracionWeb.findUnique.mockResolvedValue({ minJugadoresParaAprobar: 4 });
    mockDb.empresa.findMany.mockResolvedValue([]);
    mockDb.categoria.findMany.mockResolvedValue([{ id: 2, codigo: "6A" }]);

    const resSinConfirmar = await aprobarPreinscripcionConRevisionYCredenciales({
      preinscripcionId: 7,
      aprobados: ["V10000001", "V10000002"],
      rechazados: [],
    });

    expect(resSinConfirmar.ok).toBe(false);
    expect(resSinConfirmar.mensaje).toContain("mínimo recomendado es de 4");
    expect(mockDb.$transaction).not.toHaveBeenCalled();

    mockDb.$transaction.mockResolvedValueOnce([]);
    const resConfirmado = await aprobarPreinscripcionConRevisionYCredenciales({
      preinscripcionId: 7,
      aprobados: ["V10000001", "V10000002"],
      rechazados: [],
      confirmarBajoMinimo: true,
    });
    expect(resConfirmado.ok).toBe(true);
    expect(mockDb.$transaction).toHaveBeenCalledTimes(1);
  });

  it("en Caracas advierte con mínimo de 10 jugadores aunque el mínimo global sea 0", async () => {
    mockDb.preinscripcion.findUnique.mockResolvedValue({
      id: 8, edicionId: 2, empresa: "Acme", marca: null, sector: "Tecnología", categorias: ["6A"], contacto: "Ana",
      whatsapp: "+584140000000", correo: "ana@acme.com", situacion: "RECIBIDA", jugadores: [],
    });
    mockDb.edicion.findUnique.mockResolvedValue({ situacion: "INSCRIPCIONES_ABIERTAS", formato: "CARACAS" });
    mockDb.configuracionWeb.findUnique.mockResolvedValue({ minJugadoresParaAprobar: 0 });
    mockDb.empresa.findMany.mockResolvedValue([]);
    mockDb.categoria.findMany.mockResolvedValue([{ id: 2, codigo: "6A" }]);

    const res = await aprobarPreinscripcionConRevisionYCredenciales({
      preinscripcionId: 8,
      aprobados: Array.from({ length: 9 }, (_, i) => `V1000000${i}`),
      rechazados: [],
    });

    expect(res.ok).toBe(false);
    expect(res.mensaje).toContain("mínimo recomendado es de 10");
    expect(mockDb.$transaction).not.toHaveBeenCalled();
  });

  it("cambiarEstadoJugador exige motivo obligatorio al rechazar a un jugador ya APROBADO", async () => {
    mockDb.jugador.findFirst.mockResolvedValue({ id: 9, estado: "APROBADO" });

    const res = await cambiarEstadoJugador({
      equipoId: 1,
      jugadorId: 9,
      estado: "RECHAZADO",
      nota: "  ",
    });

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errores?.motivo).toBeTruthy();
    expect(mockDb.jugador.update).not.toHaveBeenCalled();
  });
});
