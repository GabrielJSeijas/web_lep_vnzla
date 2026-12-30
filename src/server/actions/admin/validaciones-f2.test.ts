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

  it.each([["INTERIOR", 2], ["CARACAS", 9]])(
    "el mínimo de jugadores del formato %s es informativo: aprobar con %i jugadores no se bloquea",
    async (formato, cuantos) => {
      mockDb.preinscripcion.findUnique.mockResolvedValue({
        id: 7, edicionId: 1, empresa: "Acme", marca: null, sector: "Tecnología", categorias: ["6A"], contacto: "Ana",
        whatsapp: "+584140000000", correo: "ana@acme.com", situacion: "RECIBIDA", jugadores: [],
      });
      mockDb.edicion.findUnique.mockResolvedValue({ situacion: "INSCRIPCIONES_ABIERTAS", formato });
      mockDb.empresa.findMany.mockResolvedValue([]);
      mockDb.categoria.findMany.mockResolvedValue([{ id: 2, codigo: "6A" }]);
      mockDb.$transaction.mockResolvedValueOnce([]);

      const res = await aprobarPreinscripcionConRevisionYCredenciales({
        preinscripcionId: 7,
        aprobados: Array.from({ length: cuantos }, (_, i) => `V1000000${i}`),
        rechazados: [],
      });

      expect(res.ok).toBe(true);
      expect(mockDb.$transaction).toHaveBeenCalledTimes(1);
    },
  );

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
