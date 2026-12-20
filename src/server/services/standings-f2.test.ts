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

  it("expone desempateAplicado usando serieId real (6-0 vs 5-1 y triple empate H2H)", () => {
    const tEq = [
      { id: 1, nombre: "Alfa" },
      { id: 2, nombre: "Beta" },
      { id: 3, nombre: "Gamma" },
    ];
    const set64 = [
      { juegosLocal: 6, juegosVisitante: 4 },
      { juegosLocal: 6, juegosVisitante: 4 },
    ];
    const triple = computeStandings(tEq, [
      // Serie 1: Alfa vence 2-1 a Beta (5 pts Alfa, 1 pt Beta)
      { serieId: "s1", localId: 1, visitanteId: 2, situacion: "JUGADO", ganadorId: 1, sets: set64 },
      { serieId: "s1", localId: 1, visitanteId: 2, situacion: "JUGADO", ganadorId: 1, sets: set64 },
      { serieId: "s1", localId: 1, visitanteId: 2, situacion: "JUGADO", ganadorId: 2, sets: set64 },
      // Serie 2: Beta vence 2-1 a Gamma
      { serieId: "s2", localId: 2, visitanteId: 3, situacion: "JUGADO", ganadorId: 2, sets: set64 },
      { serieId: "s2", localId: 2, visitanteId: 3, situacion: "JUGADO", ganadorId: 2, sets: set64 },
      { serieId: "s2", localId: 2, visitanteId: 3, situacion: "JUGADO", ganadorId: 3, sets: set64 },
      // Serie 3: Gamma vence 2-1 a Alfa
      { serieId: "s3", localId: 3, visitanteId: 1, situacion: "JUGADO", ganadorId: 3, sets: set64 },
      { serieId: "s3", localId: 3, visitanteId: 1, situacion: "JUGADO", ganadorId: 3, sets: set64 },
      { serieId: "s3", localId: 3, visitanteId: 1, situacion: "JUGADO", ganadorId: 1, sets: set64 },
    ]);
    expect(triple.every((f) => f.puntos === 6 && f.seriesGanadas === 1)).toBe(true);
    expect(triple[0].desempateAplicado?.esTripleOMas).toBe(true);
    expect(triple[0].desempateAplicado?.criterio).toBe(7);

    // Desempate por PG-PP (criterio 3) o SF-SC (criterio 4)
    const dos = computeStandings(
      [
        { id: 1, nombre: "Uno" },
        { id: 2, nombre: "Dos" },
        { id: 3, nombre: "Tres" },
        { id: 4, nombre: "Cuatro" },
      ],
      [
        { serieId: "a", localId: 1, visitanteId: 3, situacion: "JUGADO", ganadorId: 1, sets: [{ juegosLocal: 6, juegosVisitante: 0 }, { juegosLocal: 6, juegosVisitante: 0 }] },
        { serieId: "a", localId: 1, visitanteId: 3, situacion: "JUGADO", ganadorId: 1, sets: [{ juegosLocal: 6, juegosVisitante: 0 }, { juegosLocal: 6, juegosVisitante: 0 }] },
        { serieId: "b", localId: 2, visitanteId: 4, situacion: "JUGADO", ganadorId: 2, sets: [{ juegosLocal: 6, juegosVisitante: 4 }, { juegosLocal: 6, juegosVisitante: 4 }] },
        { serieId: "b", localId: 2, visitanteId: 4, situacion: "JUGADO", ganadorId: 2, sets: [{ juegosLocal: 6, juegosVisitante: 4 }, { juegosLocal: 6, juegosVisitante: 4 }] },
      ],
    );
    expect(dos[0].equipoId).toBe(1);
    expect(dos[0].desempateAplicado?.criterio).toBe(5);
  });
});
