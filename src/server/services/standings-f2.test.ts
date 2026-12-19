import { describe, expect, it } from "vitest";
import { calcularMarcadorWO, computeStandings } from "./standings";

describe("RF-04 · W.O. parametrizado (GAMES_6_0 y SETS_2_0)", () => {
  const equipos = [
    { id: 1, nombre: "Equipo A" },
    { id: 2, nombre: "Equipo B" },
  ];
  const partidosWO = [
    { localId: 1, visitanteId: 2, situacion: "WO" as const, ganadorId: 1, sets: [] },
  ];

  it("en modo GAMES_6_0 suma 12 games y 2 sets al ganador", () => {
    const m = calcularMarcadorWO("GAMES_6_0");
    expect(m).toEqual({ setsGanador: 2, setsPerdedor: 0, juegosGanador: 12, juegosPerdedor: 0 });

    const tabla = computeStandings(equipos, partidosWO, { modoWO: "GAMES_6_0" });
    const a = tabla.find((f) => f.equipoId === 1)!;
    const b = tabla.find((f) => f.equipoId === 2)!;

    expect(a.setsFavor).toBe(2);
    expect(a.juegosFavor).toBe(12);
    expect(a.juegosContra).toBe(0);
    expect(b.setsContra).toBe(2);
    expect(b.juegosFavor).toBe(0);
    expect(b.juegosContra).toBe(12);
  });

  it("en modo SETS_2_0 suma solo 2-0 en sets sin alterar games", () => {
    const m = calcularMarcadorWO("SETS_2_0");
    expect(m).toEqual({ setsGanador: 2, setsPerdedor: 0, juegosGanador: 0, juegosPerdedor: 0 });

    const tabla = computeStandings(equipos, partidosWO, { modoWO: "SETS_2_0" });
    const a = tabla.find((f) => f.equipoId === 1)!;
    const b = tabla.find((f) => f.equipoId === 2)!;

    expect(a.setsFavor).toBe(2);
    expect(a.juegosFavor).toBe(0);
    expect(a.juegosContra).toBe(0);
    expect(b.setsContra).toBe(2);
    expect(b.juegosFavor).toBe(0);
    expect(b.juegosContra).toBe(0);
  });
});
