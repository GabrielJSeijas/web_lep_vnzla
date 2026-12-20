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

  it("criterio 2 (SG): desempata igual puntaje por más series ganadas", () => {
    const eq = [
      { id: 1, nombre: "Alfa" },
      { id: 2, nombre: "Beta" },
      { id: 3, nombre: "Rival" },
    ];
    const s64 = [
      { juegosLocal: 6, juegosVisitante: 4 },
      { juegosLocal: 6, juegosVisitante: 4 },
    ];
    // Alfa gana 1 serie 2-1 (5 pts, 1 SG).
    // Beta gana 1 partido en 5 series distintas (5 pts, 0 SG).
    const tabla = computeStandings(eq, [
      { serieId: "a1", localId: 1, visitanteId: 3, situacion: "JUGADO", ganadorId: 1, sets: s64 },
      { serieId: "a1", localId: 1, visitanteId: 3, situacion: "JUGADO", ganadorId: 1, sets: s64 },
      { serieId: "a1", localId: 1, visitanteId: 3, situacion: "JUGADO", ganadorId: 3, sets: s64 },
      { serieId: "b1", localId: 2, visitanteId: 3, situacion: "JUGADO", ganadorId: 2, sets: s64 },
      { serieId: "b2", localId: 2, visitanteId: 3, situacion: "JUGADO", ganadorId: 2, sets: s64 },
      { serieId: "b3", localId: 2, visitanteId: 3, situacion: "JUGADO", ganadorId: 2, sets: s64 },
      { serieId: "b4", localId: 2, visitanteId: 3, situacion: "JUGADO", ganadorId: 2, sets: s64 },
      { serieId: "b5", localId: 2, visitanteId: 3, situacion: "JUGADO", ganadorId: 2, sets: s64 },
    ]);
    const alfa = tabla.find((f) => f.equipoId === 1)!;
    const beta = tabla.find((f) => f.equipoId === 2)!;
    expect(alfa.puntos).toBe(5);
    expect(beta.puntos).toBe(5);
    expect(tabla.indexOf(alfa)).toBeLessThan(tabla.indexOf(beta));
    expect(alfa.desempateAplicado?.criterio).toBe(2);
    expect(alfa.desempateAplicado?.esTripleOMas).toBe(false);
  });

  it("criterio 3 (PG−PP): desempata 2-0 (5 pts, +2) sobre 2-1 (5 pts, +1)", () => {
    const s64 = [
      { juegosLocal: 6, juegosVisitante: 4 },
      { juegosLocal: 6, juegosVisitante: 4 },
    ];
    const tabla = computeStandings(
      [
        { id: 1, nombre: "Uno" },
        { id: 2, nombre: "Dos" },
        { id: 3, nombre: "Tres" },
        { id: 4, nombre: "Cuatro" },
      ],
      [
        { serieId: "s1", localId: 1, visitanteId: 3, situacion: "JUGADO", ganadorId: 1, sets: s64 },
        { serieId: "s1", localId: 1, visitanteId: 3, situacion: "JUGADO", ganadorId: 1, sets: s64 },
        { serieId: "s2", localId: 2, visitanteId: 4, situacion: "JUGADO", ganadorId: 2, sets: s64 },
        { serieId: "s2", localId: 2, visitanteId: 4, situacion: "JUGADO", ganadorId: 2, sets: s64 },
        { serieId: "s2", localId: 2, visitanteId: 4, situacion: "JUGADO", ganadorId: 4, sets: s64 },
      ],
    );
    expect(tabla[0].equipoId).toBe(1);
    expect(tabla[1].equipoId).toBe(2);
    expect(tabla[0].desempateAplicado?.criterio).toBe(3);
  });

  it("criterio 4 (SF−SC): desempata igual Pts, SG y PG−PP por diferencia de sets", () => {
    const s20 = [
      { juegosLocal: 6, juegosVisitante: 4 },
      { juegosLocal: 6, juegosVisitante: 4 },
    ];
    const s21 = [
      { juegosLocal: 6, juegosVisitante: 4 },
      { juegosLocal: 4, juegosVisitante: 6 },
      { juegosLocal: 10, juegosVisitante: 8 },
    ];
    const tabla = computeStandings(
      [
        { id: 1, nombre: "Uno" },
        { id: 2, nombre: "Dos" },
        { id: 3, nombre: "Tres" },
        { id: 4, nombre: "Cuatro" },
      ],
      [
        { serieId: "s1", localId: 1, visitanteId: 3, situacion: "JUGADO", ganadorId: 1, sets: s20 },
        { serieId: "s1", localId: 1, visitanteId: 3, situacion: "JUGADO", ganadorId: 1, sets: s20 },
        { serieId: "s2", localId: 2, visitanteId: 4, situacion: "JUGADO", ganadorId: 2, sets: s21 },
        { serieId: "s2", localId: 2, visitanteId: 4, situacion: "JUGADO", ganadorId: 2, sets: s21 },
      ],
    );
    expect(tabla[0].equipoId).toBe(1);
    expect(tabla[0].desempateAplicado?.criterio).toBe(4);
  });

  it("criterio 6 (H2H series doble y triple empate): desempata por mini-tabla de series", () => {
    const s64 = [
      { juegosLocal: 6, juegosVisitante: 4 },
      { juegosLocal: 6, juegosVisitante: 4 },
    ];
    const serie21 = (serieId: string, gana: number, pierde: number) => [
      { serieId, localId: gana, visitanteId: pierde, situacion: "JUGADO" as const, ganadorId: gana, sets: s64 },
      { serieId, localId: gana, visitanteId: pierde, situacion: "JUGADO" as const, ganadorId: gana, sets: s64 },
      { serieId, localId: gana, visitanteId: pierde, situacion: "JUGADO" as const, ganadorId: pierde, sets: s64 },
    ];

    // Doble empate entre A(1) y B(2): C(3) queda arriba, D(4) abajo; A venció a B en serie.
    const doble = computeStandings(
      [
        { id: 1, nombre: "Zeta" },
        { id: 2, nombre: "Alfa" },
        { id: 3, nombre: "Lider" },
        { id: 4, nombre: "Cola" },
      ],
      [
        ...serie21("ab", 1, 2),
        ...serie21("ca", 3, 1),
        ...serie21("bd", 2, 4),
        ...serie21("cd", 3, 4),
      ],
    );
    const posA = doble.findIndex((f) => f.equipoId === 1);
    const posB = doble.findIndex((f) => f.equipoId === 2);
    expect(posA).toBeLessThan(posB);
    expect(doble[posA].desempateAplicado?.criterio).toBe(6);
    expect(doble[posA].desempateAplicado?.detalle).toContain("H2H (series):");
    expect(doble[posA].desempateAplicado?.esTripleOMas).toBe(false);

    // Triple empate entre A(1), B(2), C(3): todos 12 pts, 2 SG, 6-6, 0 sets, 0 games.
    // Entre ellos: A venció a B y C (2 SG), B venció a C (1 SG), C (0 SG). D queda aparte con 3 SG.
    const triple = computeStandings(
      [
        { id: 1, nombre: "Zeta" },
        { id: 2, nombre: "Medio" },
        { id: 3, nombre: "Alfa" },
        { id: 4, nombre: "Fuera" },
      ],
      [
        ...serie21("ab", 1, 2),
        ...serie21("ac", 1, 3),
        ...serie21("bc", 2, 3),
        ...serie21("da1", 4, 1),
        ...serie21("da2", 4, 1),
        ...serie21("db1", 4, 2),
        ...serie21("bd2", 2, 4),
        ...serie21("cd1", 3, 4),
        ...serie21("cd2", 3, 4),
      ],
    );
    const trio = triple.filter((f) => [1, 2, 3].includes(f.equipoId));
    expect(trio.every((f) => f.puntos === 12 && f.seriesGanadas === 2)).toBe(true);
    expect(trio.map((f) => f.equipoId)).toEqual([1, 2, 3]);
    expect(trio[0].desempateAplicado?.criterio).toBe(6);
    expect(trio[0].desempateAplicado?.esTripleOMas).toBe(true);
    expect(trio[0].desempateAplicado?.detalle).toContain("Mini-tabla H2H (series):");
  });

  it("criterio 6 (H2H partidos doble y triple empate): desempata cuando series H2H empatan en 0", () => {
    const s64 = [
      { juegosLocal: 6, juegosVisitante: 4 },
      { juegosLocal: 6, juegosVisitante: 4 },
    ];
    const duelo = (serieId: string, gana: number, pierde: number) => ({
      serieId,
      localId: gana,
      visitanteId: pierde,
      situacion: "JUGADO" as const,
      ganadorId: gana,
      sets: s64,
    });

    // Doble empate A(1) vs B(2), 1 pt c/u, 0 SG, 1-1. A le ganó el duelo directo a B.
    const doble = computeStandings(
      [
        { id: 1, nombre: "Zeta" },
        { id: 2, nombre: "Alfa" },
        { id: 3, nombre: "Lider" },
        { id: 4, nombre: "Cola" },
      ],
      [duelo("ab", 1, 2), duelo("ca", 3, 1), duelo("bd", 2, 4), duelo("cd", 3, 4)],
    );
    const posA = doble.findIndex((f) => f.equipoId === 1);
    const posB = doble.findIndex((f) => f.equipoId === 2);
    expect(posA).toBeLessThan(posB);
    expect(doble[posA].desempateAplicado?.criterio).toBe(6);
    expect(doble[posA].desempateAplicado?.detalle).toContain("H2H (partidos):");

    // Triple empate A(1), B(2), C(3): todos 2 pts, 0 SG, 2-2. Entre ellos: A=2, B=1, C=0.
    const triple = computeStandings(
      [
        { id: 1, nombre: "Zeta" },
        { id: 2, nombre: "Medio" },
        { id: 3, nombre: "Alfa" },
        { id: 4, nombre: "Fuera" },
      ],
      [
        duelo("ab", 1, 2),
        duelo("ac", 1, 3),
        duelo("bc", 2, 3),
        duelo("da1", 4, 1),
        duelo("da2", 4, 1),
        duelo("db1", 4, 2),
        duelo("bd2", 2, 4),
        duelo("cd1", 3, 4),
        duelo("cd2", 3, 4),
      ],
    );
    const trio = triple.filter((f) => [1, 2, 3].includes(f.equipoId));
    expect(trio.every((f) => f.puntos === 2 && f.seriesGanadas === 0)).toBe(true);
    expect(trio.map((f) => f.equipoId)).toEqual([1, 2, 3]);
    expect(trio[0].desempateAplicado?.criterio).toBe(6);
    expect(trio[0].desempateAplicado?.esTripleOMas).toBe(true);
    expect(trio[0].desempateAplicado?.detalle).toContain("Mini-tabla H2H (partidos):");
  });
});
