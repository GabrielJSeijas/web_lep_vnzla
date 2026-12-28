import { describe, expect, it } from "vitest";
import { validarAlineacionSerie, validarMarcador } from "./marcador";

const s = (local: number, visitante: number) => ({ local, visitante });

describe("validarMarcador", () => {
  it("gana en dos sets", () => {
    expect(validarMarcador([s(6, 3), s(6, 4)])).toMatchObject({ ok: true, ganador: "local", setsLocal: 2 });
  });
  it("acepta 7-5 y 7-6", () => {
    expect(validarMarcador([s(5, 7), s(6, 7)])).toMatchObject({ ok: true, ganador: "visitante" });
  });
  it("1-1 exige super tie-break y el ganador sale de él", () => {
    expect(validarMarcador([s(6, 4), s(3, 6)])).toMatchObject({ ok: false });
    expect(validarMarcador([s(6, 4), s(3, 6), s(8, 10)])).toMatchObject({ ok: true, ganador: "visitante", setsVisitante: 2 });
  });
  it("super tie-break: 10 con 2 de ventaja, o 2 exactos si pasa de 10", () => {
    expect(validarMarcador([s(6, 4), s(3, 6), s(11, 9)])).toMatchObject({ ok: true });
    expect(validarMarcador([s(6, 4), s(3, 6), s(10, 9)])).toMatchObject({ ok: false });
    expect(validarMarcador([s(6, 4), s(3, 6), s(12, 9)])).toMatchObject({ ok: false });
  });
  it("rechaza sets que no existen", () => {
    expect(validarMarcador([s(6, 5), s(6, 0)])).toMatchObject({ ok: false });
    expect(validarMarcador([s(8, 6), s(6, 0)])).toMatchObject({ ok: false });
    expect(validarMarcador([s(7, 4), s(6, 0)])).toMatchObject({ ok: false });
  });
  it("con 2-0 no hay tercer set", () => {
    expect(validarMarcador([s(6, 0), s(6, 0), s(10, 0)])).toMatchObject({ ok: false });
  });
});

describe("validarAlineacionSerie", () => {
  it("permite W.O. sin alineación sin marcar alerta", () => {
    expect(
      validarAlineacionSerie({
        partidoId: 2,
        ordenEnSerie: 2,
        jugadoresLocalIds: [],
        jugadoresVisitanteIds: [],
        duelosPrevios: [],
        esWO: true,
      }),
    ).toEqual({ ok: true, sinAlineacion: false });
  });

  it("en duelo normal sin alineación permite guardar con sinAlineacion: true", () => {
    expect(
      validarAlineacionSerie({
        partidoId: 1,
        ordenEnSerie: 1,
        jugadoresLocalIds: [10],
        jugadoresVisitanteIds: [20, 21],
        duelosPrevios: [],
      }),
    ).toEqual({ ok: true, sinAlineacion: true });
  });

  it("bloquea repetir un jugador dentro de la misma serie (D1 -> D2)", () => {
    const r = validarAlineacionSerie({
      partidoId: 2,
      ordenEnSerie: 2,
      jugadoresLocalIds: [10, 12],
      jugadoresVisitanteIds: [22, 23],
      duelosPrevios: [{ partidoId: 1, ordenEnSerie: 1, jugadoresIds: [10, 11, 20, 21] }],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.jugadorConflictoId).toBe(10);
    expect(r.dueloConflictoOrden).toBe(1);
  });

  it("bloquea repetir un jugador visitante entre D1 y D3", () => {
    const r = validarAlineacionSerie({
      partidoId: 3,
      ordenEnSerie: 3,
      jugadoresLocalIds: [14, 15],
      jugadoresVisitanteIds: [21, 24],
      duelosPrevios: [
        { partidoId: 1, ordenEnSerie: 1, jugadoresIds: [10, 11, 20, 21] },
        { partidoId: 2, ordenEnSerie: 2, jugadoresIds: [12, 13, 22, 23] },
      ],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.jugadorConflictoId).toBe(21);
    expect(r.dueloConflictoOrden).toBe(1);
  });

  it("bloquea duplicar un jugador en el mismo duelo o pasar de 2 por lado", () => {
    expect(
      validarAlineacionSerie({
        partidoId: 1,
        ordenEnSerie: 1,
        jugadoresLocalIds: [10, 10],
        jugadoresVisitanteIds: [20, 21],
        duelosPrevios: [],
      }).ok,
    ).toBe(false);

    expect(
      validarAlineacionSerie({
        partidoId: 1,
        ordenEnSerie: 1,
        jugadoresLocalIds: [10, 11, 12],
        jugadoresVisitanteIds: [20, 21],
        duelosPrevios: [],
      }).ok,
    ).toBe(false);
  });
});
