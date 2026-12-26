import { beforeEach, describe, expect, it, vi } from "vitest";
import { tableroVacio } from "@/lib/jornadas/reglas";

const txMock = vi.hoisted(() => ({
  bloqueHorario: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
  },
  partido: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    deleteMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  edicion: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  eventoPartido: { create: vi.fn() },
  auditoria: { create: vi.fn() },
}));

const dbMock = vi.hoisted(() => ({
  edicion: { findUnique: vi.fn() },
  equipo: { findMany: vi.fn() },
  bloqueHorario: { findMany: vi.fn() },
  partido: { findMany: vi.fn() },
  $transaction: vi.fn((fn: (tx: typeof txMock) => unknown) => fn(txMock)),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../db", () => ({ db: dbMock }));
vi.mock("../../services/eventos", () => ({ registrarEventoPartido: vi.fn() }));
vi.mock("../../services/auditoria", () => ({ registrar: vi.fn() }));

import {
  actualizarCanchasBloque,
  ajustarHorarioPostPublicacion,
  guardarBorradorJornadas,
  jornadasDisponibles,
  obtenerTableroJornadas,
  publicarJornadas,
} from "./index";

const EQUIPOS = [
  { id: 1, categoriaId: 10, sufijo: "", logoUrl: "/eq1.svg", empresa: { nombre: "Alpha", marca: null, logoUrl: null } },
  { id: 2, categoriaId: 10, sufijo: "", logoUrl: null, empresa: { nombre: "Beta", marca: null, logoUrl: "/beta.png" } },
  { id: 3, categoriaId: 20, sufijo: "", logoUrl: null, empresa: { nombre: "Gamma", marca: null, logoUrl: null } },
];

describe("E2 · Adaptador PostgreSQL de Jornadas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbMock.edicion.findUnique.mockResolvedValue({
      formato: "CARACAS",
      sedeId: 5,
      fechaInicio: new Date("2027-02-01T00:00:00.000Z"),
      situacion: "EN_JUEGO",
      estadoJornadas: "BORRADOR",
      jornadasPublicadasEn: null,
      sede: { canchas: 3 },
    });
    dbMock.equipo.findMany.mockResolvedValue(EQUIPOS);
    dbMock.bloqueHorario.findMany.mockResolvedValue([]);
    dbMock.partido.findMany.mockResolvedValue([]);
    txMock.bloqueHorario.findMany.mockResolvedValue([]);
    let nextId = 100;
    txMock.bloqueHorario.create.mockImplementation(async () => ({ id: nextId++ }));
  });

  it("está disponible en todos los entornos", () => {
    expect(jornadasDisponibles()).toBe(true);
  });

  it("devuelve tableroVacio cuando aún no hay bloques guardados", async () => {
    const t = await obtenerTableroJornadas(1);
    expect(t).not.toBeNull();
    expect(t!.estado).toBe("BORRADOR");
    expect(t!.equipos).toHaveLength(3);
    expect(t!.equipos[0].logoUrl).toBe("/eq1.svg");
    expect(t!.equipos[1].logoUrl).toBe("/beta.png");
    expect(t!.jornadas.at(-1)?.etiqueta).toBe("Semifinales y final");
  });

  it("guarda solo huecos con 1 o 2 equipos (no crea Partido para huecos vacíos)", async () => {
    const equipos = [
      { id: "1", nombre: "Alpha", logoUrl: "/eq1.svg", iniciales: "AL" },
      { id: "2", nombre: "Beta", logoUrl: "/beta.png", iniciales: "BE" },
    ];
    const t = tableroVacio({ edicionId: "1", formato: "CARACAS", equipos, canchas: 2 });
    t.jornadas[0].bloques[0].huecos[0].local = equipos[0];
    t.jornadas[0].bloques[0].huecos[0].visitante = equipos[1];
    t.jornadas[0].bloques[0].huecos[1].local = equipos[0]; // solo 1 equipo → usa cat 10

    // Justificamos el choque de Alpha en dos huecos del mismo bloque.
    t.jornadas[0].bloques[0].huecos[0].excepcion = { motivo: "Ajuste autorizado" };
    t.jornadas[0].bloques[0].huecos[1].excepcion = { motivo: "Ajuste autorizado" };

    await guardarBorradorJornadas(1, t, { id: 1, usuario: "admin" });
    expect(txMock.partido.create).toHaveBeenCalledTimes(2);
    expect(txMock.partido.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          categoriaId: 10,
          localId: 1,
          visitanteId: 2,
          motivoExcepcion: "Ajuste autorizado",
          estadoConflicto: "EXCEPCION_CONFIRMADA",
        }),
      }),
    );
  });

  it("rechaza choques sin motivo", async () => {
    const equipos = [{ id: "1", nombre: "Alpha", logoUrl: null, iniciales: "AL" }];
    const t = tableroVacio({ edicionId: "1", formato: "CARACAS", equipos, canchas: 2 });
    t.jornadas[0].bloques[0].huecos[0].local = equipos[0];
    t.jornadas[0].bloques[0].huecos[0].visitante = equipos[0];

    await expect(guardarBorradorJornadas(1, t)).rejects.toThrow(/choque/i);
    expect(txMock.partido.create).not.toHaveBeenCalled();
  });

  it("rechaza equipos de categorías distintas en el mismo hueco", async () => {
    const eqA = { id: "1", nombre: "Alpha", logoUrl: null, iniciales: "AL" };
    const eqC = { id: "3", nombre: "Gamma", logoUrl: null, iniciales: "GA" };
    const t = tableroVacio({ edicionId: "1", formato: "CARACAS", equipos: [eqA, eqC], canchas: 2 });
    t.jornadas[0].bloques[0].huecos[0].local = eqA;
    t.jornadas[0].bloques[0].huecos[0].visitante = eqC;

    await expect(guardarBorradorJornadas(1, t)).rejects.toThrow(/categorías distintas/i);
  });

  it("rechaza guardar cuando las jornadas ya están PUBLICADAS o la edición está FINALIZADA", async () => {
    const t = tableroVacio({ edicionId: "1", formato: "CARACAS", equipos: [], canchas: 2 });
    dbMock.edicion.findUnique.mockResolvedValueOnce({
      sedeId: 5, fechaInicio: new Date(), situacion: "EN_JUEGO", estadoJornadas: "PUBLICADAS",
    });
    await expect(guardarBorradorJornadas(1, t)).rejects.toThrow(/publicadas/i);

    dbMock.edicion.findUnique.mockResolvedValueOnce({
      sedeId: 5, fechaInicio: new Date(), situacion: "FINALIZADA", estadoJornadas: "BORRADOR",
    });
    await expect(guardarBorradorJornadas(1, t)).rejects.toThrow(/finalizada/i);
  });

  it("publicarJornadas promueve BORRADOR a OFICIAL y devuelve avisos sin bloquear por huecos vacíos", async () => {
    txMock.edicion.findUnique.mockResolvedValue({ situacion: "EN_JUEGO", estadoJornadas: "BORRADOR" });
    txMock.partido.updateMany.mockResolvedValue({ count: 3 });

    const { avisos } = await publicarJornadas(1, { id: 1, usuario: "admin", rol: "ADMIN" });
    expect(avisos.choquesSinMotivo).toBe(0);
    expect(avisos.huecosVacios).toBeGreaterThan(0);
    expect(txMock.partido.updateMany).toHaveBeenCalledWith({
      where: { edicionId: 1, esVigente: true, estadoLlave: "BORRADOR" },
      data: { estadoLlave: "OFICIAL" },
    });
    expect(txMock.edicion.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ estadoJornadas: "PUBLICADAS", jornadasPublicadasPor: "admin" }),
      }),
    );
  });

  it("ajustarHorarioPostPublicacion exige ADMIN, motivo obligatorio y partido sin resultado", async () => {
    await expect(
      ajustarHorarioPostPublicacion({
        partidoId: 10,
        bloqueHorarioId: 2,
        cancha: "1",
        motivo: "Lluvia",
        actor: { id: 2, usuario: "mesa", rol: "MESA_TECNICA" },
      }),
    ).rejects.toThrow(/administrador/i);

    await expect(
      ajustarHorarioPostPublicacion({
        partidoId: 10,
        bloqueHorarioId: 2,
        cancha: "1",
        motivo: "   ",
        actor: { id: 1, usuario: "admin", rol: "ADMIN" },
      }),
    ).rejects.toThrow(/motivo/i);

    txMock.partido.findUnique.mockResolvedValueOnce({
      id: 10, edicionId: 1, categoriaId: 10, bloqueHorarioId: 1, cancha: "2",
      situacion: "JUGADO", versionLlave: 1,
      edicion: { situacion: "EN_JUEGO", estadoJornadas: "PUBLICADAS" },
      _count: { sets: 2 },
    });
    await expect(
      ajustarHorarioPostPublicacion({
        partidoId: 10,
        bloqueHorarioId: 2,
        cancha: "1",
        motivo: "Cambio",
        actor: { id: 1, usuario: "admin", rol: "ADMIN" },
      }),
    ).rejects.toThrow(/resultado/i);

    txMock.partido.findUnique.mockResolvedValueOnce({
      id: 10, edicionId: 1, categoriaId: 10, bloqueHorarioId: 1, cancha: "2",
      situacion: "PROGRAMADO", versionLlave: 1,
      edicion: { situacion: "EN_JUEGO", estadoJornadas: "PUBLICADAS" },
      _count: { sets: 0 },
    });
    await ajustarHorarioPostPublicacion({
      partidoId: 10,
      bloqueHorarioId: 2,
      cancha: "1",
      motivo: "Mantenimiento de cancha",
      actor: { id: 1, usuario: "admin", rol: "ADMIN" },
    });
    expect(txMock.partido.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { bloqueHorarioId: 2, cancha: "1" },
    });
  });

  it("actualizarCanchasBloque desubica partidos sin borrarlos al reducir canchas", async () => {
    txMock.bloqueHorario.findUnique.mockResolvedValue({
      id: 5, edicionId: 1, partidosPorBloque: 5,
      edicion: { situacion: "EN_JUEGO", estadoJornadas: "PUBLICADAS" },
    });
    txMock.partido.findMany.mockResolvedValue([
      { id: 10, cancha: "2" },
      { id: 11, cancha: "5" },
    ]);
    txMock.partido.updateMany.mockResolvedValue({ count: 1 });

    const res = await actualizarCanchasBloque({
      bloqueHorarioId: 5,
      nuevasCanchas: 3,
      actor: { id: 1, usuario: "admin", rol: "ADMIN" },
    });
    expect(res.desubicados).toBe(1);
    expect(txMock.partido.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [11] } },
      data: { bloqueHorarioId: null, cancha: null },
    });
    expect(txMock.bloqueHorario.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { partidosPorBloque: 3 },
    });
  });
});
