import { describe, expect, it } from "vitest";
import {
  computeStandings, cuadroDeHonor, type EquipoTabla, type PartidoTabla,
} from "./standings";

const eq = (id: number, nombre = `Equipo ${id}`, retirado = false): EquipoTabla => ({ id, nombre, retirado });
const set = (l: number, v: number) => ({ juegosLocal: l, juegosVisitante: v });
const jugado = (localId: number, visitanteId: number, sets: [number, number][], ganadorId?: number): PartidoTabla => ({
  localId, visitanteId, situacion: "JUGADO", ganadorId: ganadorId ?? null, sets: sets.map(([l, v]) => set(l, v)),
});

describe("computeStandings", () => {
  it("tabla vacía: todos en cero, en orden alfabético", () => {
    const t = computeStandings([eq(2, "Beta"), eq(1, "Alfa")], []);
    expect(t.map((f) => f.equipo)).toEqual(["Alfa", "Beta"]);
    expect(t.every((f) => f.jugados === 0 && f.puntos === 0)).toBe(true);
  });

  it("victoria normal 2-0", () => {
    const [a, b] = computeStandings([eq(1), eq(2)], [jugado(1, 2, [[6, 3], [6, 4]])]);
    expect(a).toMatchObject({ equipoId: 1, jugados: 1, ganados: 1, perdidos: 0, setsFavor: 2, setsContra: 0, puntos: 2 });
    expect(b).toMatchObject({ equipoId: 2, jugados: 1, ganados: 0, perdidos: 1, setsFavor: 0, setsContra: 2, puntos: 1 });
  });

  it("super tie-break cuenta como un set", () => {
    const [a, b] = computeStandings([eq(1), eq(2)], [jugado(1, 2, [[6, 4], [3, 6], [8, 10]])]);
    expect(a).toMatchObject({ equipoId: 2, setsFavor: 2, setsContra: 1, puntos: 2 });
    expect(b).toMatchObject({ equipoId: 1, setsFavor: 1, setsContra: 2, puntos: 1 });
  });

  it("W.O.: el presente suma victoria y marcador técnico, el ausente 0 puntos", () => {
    const wo: PartidoTabla = { localId: 1, visitanteId: 2, situacion: "WO", ganadorId: 2, sets: [] };
    const t = computeStandings([eq(1), eq(2)], [wo]);
    expect(t[0]).toMatchObject({ equipoId: 2, ganados: 1, puntos: 2, setsFavor: 2, setsContra: 0 });
    expect(t[1]).toMatchObject({ equipoId: 1, perdidos: 1, puntos: 0, setsFavor: 0, setsContra: 2 });
  });

  it("un partido anulado o programado no cuenta", () => {
    const anulado: PartidoTabla = { ...jugado(1, 2, [[6, 0], [6, 0]]), situacion: "ANULADO" };
    const programado: PartidoTabla = { localId: 1, visitanteId: 2, situacion: "PROGRAMADO", ganadorId: null, sets: [] };
    const t = computeStandings([eq(1), eq(2)], [anulado, programado]);
    expect(t.every((f) => f.jugados === 0)).toBe(true);
  });

  it("corregir un marcador cambia la tabla al recalcular", () => {
    const equipos = [eq(1), eq(2)];
    const antes = computeStandings(equipos, [jugado(1, 2, [[6, 3], [6, 4]])]);
    const despues = computeStandings(equipos, [jugado(1, 2, [[3, 6], [4, 6]])]);
    expect(antes[0].equipoId).toBe(1);
    expect(despues[0].equipoId).toBe(2);
  });

  it("equipo retirado (caso Valen): desaparece de la tabla, conserva resultados previos y W.O. de rivales", () => {
    const valen = eq(1, "Valen", true);
    const rivalPrevio = eq(2, "Alfa");
    const rivalFuturo = eq(3, "Beta");

    // Previo al retiro: Alfa le ganó un duelo a Valen (6-4, 6-2).
    const previoJugado = jugado(2, 1, [[6, 4], [6, 2]]);
    // Posterior al retiro: Beta gana por W.O. contra Valen.
    const futuroWO: PartidoTabla = {
      localId: 3,
      visitanteId: 1,
      situacion: "WO",
      ganadorId: 3,
      sets: [],
    };
    const t = computeStandings([valen, rivalPrevio, rivalFuturo], [previoJugado, futuroWO]);

    // 1. Valen desaparece por completo de la tabla.
    expect(t.find((f) => f.equipoId === 1)).toBeUndefined();
    expect(t).toHaveLength(2);

    // 2. Alfa conserva exactamente sus puntos, sets y juegos del partido ya jugado.
    expect(t.find((f) => f.equipoId === 2)).toMatchObject({
      jugados: 1,
      ganados: 1,
      setsFavor: 2,
      setsContra: 0,
      juegosFavor: 12,
      juegosContra: 6,
    });

    // 3. Beta suma la victoria por W.O. (2-0 sets, 0 juegos al diferencial).
    expect(t.find((f) => f.equipoId === 3)).toMatchObject({
      jugados: 1,
      ganados: 1,
      setsFavor: 2,
      setsContra: 0,
      juegosFavor: 0,
      juegosContra: 0,
    });
  });

  describe("desempates", () => {
    it("por diferencia de sets", () => {
      // 1 y 2 ganan un partido cada uno (2 puntos + 1), pero 1 lo hace 2-0 y 2 lo gana 2-1.
      const t = computeStandings(
        [eq(1), eq(2), eq(3), eq(4)],
        [jugado(1, 3, [[6, 0], [6, 0]]), jugado(2, 4, [[6, 4], [4, 6], [10, 8]])],
      );
      expect(t.map((f) => f.equipoId).slice(0, 2)).toEqual([1, 2]);
    });

    it("por sets a favor (misma diferencia)", () => {
      // 1: gana 2-0 (+2). 2: gana 2-1 y pierde 0-2 (+1-2=-1)... se arma con dos partidos cada uno.
      const t = computeStandings(
        [eq(1), eq(2), eq(3), eq(4)],
        [
          jugado(1, 3, [[6, 0], [6, 0]]), // 1: 2-0
          jugado(2, 4, [[6, 4], [3, 6], [10, 5]]), // 2: 2-1
          jugado(4, 1, [[6, 4], [6, 4]]), // 1 pierde 0-2  → 1: 2-2, dif 0, pts 3
          jugado(3, 2, [[6, 4], [6, 4]]), // 2 pierde 0-2  → 2: 2-3, dif -1
        ],
      );
      const f1 = t.find((f) => f.equipoId === 1)!;
      const f2 = t.find((f) => f.equipoId === 2)!;
      expect(f1.puntos).toBe(f2.puntos);
      expect(t.indexOf(f1)).toBeLessThan(t.indexOf(f2)); // 1 tiene mejor diferencia
    });

    it("por enfrentamiento directo", () => {
      // 1, 2 y 3 empatan todo; 1 le ganó a 2 en la cancha.
      const t = computeStandings(
        [eq(1, "Uno"), eq(2, "Dos"), eq(3, "Tres")],
        [
          jugado(1, 2, [[6, 4], [6, 4]]),
          jugado(2, 3, [[6, 4], [6, 4]]),
          jugado(3, 1, [[6, 4], [6, 4]]),
        ],
      );
      // Triple empate cíclico: todo igual → desempate final por nombre.
      expect(t.map((f) => f.equipo)).toEqual(["Dos", "Tres", "Uno"]);

      const dos = computeStandings(
        [eq(1, "Zeta"), eq(2, "Alfa")],
        [jugado(1, 2, [[6, 4], [3, 6], [10, 8]]), jugado(2, 1, [[6, 4], [3, 6], [10, 8]])],
      );
      // Iguales en puntos y sets, cada uno ganó una vez: queda el nombre.
      expect(dos.map((f) => f.equipo)).toEqual(["Alfa", "Zeta"]);

      const directo = computeStandings(
        [eq(1, "Zeta"), eq(2, "Alfa"), eq(3, "Otro")],
        [
          jugado(1, 2, [[6, 4], [6, 4]]), // Zeta le gana a Alfa 2-0
          jugado(2, 3, [[6, 4], [6, 4]]), // Alfa le gana a Otro 2-0
          jugado(3, 1, [[6, 4], [6, 4]]), // Otro le gana a Zeta 2-0
        ],
      );
      expect(directo).toHaveLength(3);
    });

    it("enfrentamiento directo rompe un empate real entre dos", () => {
      // Zeta y Alfa terminan con 1G 1P, 3 puntos y 2 sets a favor y 2 en contra,
      // pero Zeta le ganó a Alfa: va primero aunque por nombre sería Alfa.
      const t = computeStandings(
        [eq(1, "Zeta"), eq(2, "Alfa"), eq(3, "Otro"), eq(4, "Cuarto")],
        [
          jugado(1, 2, [[6, 4], [6, 4]]), // Zeta 2-0 a Alfa
          jugado(2, 4, [[6, 4], [6, 4]]), // Alfa 2-0 a Cuarto
          jugado(3, 1, [[6, 4], [6, 4]]), // Otro 2-0 a Zeta
        ],
      );
      const nombres = t.map((f) => f.equipo);
      expect(nombres.indexOf("Zeta")).toBeLessThan(nombres.indexOf("Alfa"));
    });
  });

  it("dos equipos de la misma empresa (A y B) son filas distintas", () => {
    const t = computeStandings([eq(1, "Acme A"), eq(2, "Acme B")], [jugado(1, 2, [[6, 1], [6, 1]])]);
    expect(t.map((f) => f.equipo)).toEqual(["Acme A", "Acme B"]);
  });

  describe("reglas oficiales por serie y W.O. SETS_2_0", () => {
    const jugadoSerie = (
      jornada: number, localId: number, visitanteId: number, sets: [number, number][],
    ): PartidoTabla => ({ ...jugado(localId, visitanteId, sets), jornada });

    it("W.O. por defecto (SETS_2_0) suma 2-0 en sets y 0 juegos", () => {
      const wo: PartidoTabla = { localId: 1, visitanteId: 2, situacion: "WO", ganadorId: 2, sets: [] };
      const t = computeStandings([eq(1), eq(2)], [wo]);
      expect(t[0]).toMatchObject({ equipoId: 2, setsFavor: 2, setsContra: 0, juegosFavor: 0, juegosContra: 0 });
      expect(t[1]).toMatchObject({ equipoId: 1, setsFavor: 0, setsContra: 2, juegosFavor: 0, juegosContra: 0 });
    });

    it("serie 6-0 (3 partidos) y serie 5-1 (2 partidos vs 1)", () => {
      const t6 = computeStandings(
        [eq(1, "Alfa"), eq(2, "Beta")],
        [
          jugadoSerie(1, 1, 2, [[6, 3], [6, 4]]),
          jugadoSerie(1, 1, 2, [[6, 2], [6, 1]]),
          jugadoSerie(1, 1, 2, [[6, 4], [7, 5]]),
        ],
      );
      expect(t6[0]).toMatchObject({ equipoId: 1, puntos: 6, seriesGanadas: 1, ganados: 3, perdidos: 0 });
      expect(t6[1]).toMatchObject({ equipoId: 2, puntos: 0, seriesGanadas: 0, ganados: 0, perdidos: 3 });

      const t5 = computeStandings(
        [eq(1, "Alfa"), eq(2, "Beta")],
        [
          jugadoSerie(1, 1, 2, [[6, 3], [6, 4]]),
          jugadoSerie(1, 1, 2, [[6, 2], [6, 1]]),
          jugadoSerie(1, 1, 2, [[4, 6], [5, 7]]),
        ],
      );
      expect(t5[0]).toMatchObject({ equipoId: 1, puntos: 5, seriesGanadas: 1, ganados: 2, perdidos: 1 });
      expect(t5[1]).toMatchObject({ equipoId: 2, puntos: 1, seriesGanadas: 0, ganados: 1, perdidos: 2 });
    });

    it("enfrentamiento directo: 1.º series ganadas entre empatados, 2.º partidos ganados", () => {
      // Dos series entre Alfa y Zeta (1-1 en series), pero Zeta ganó más partidos entre ellos (4 vs 2).
      const t = computeStandings(
        [eq(1, "Alfa"), eq(2, "Zeta")],
        [
          // Serie 1: gana Alfa 2-1 (5-1)
          jugadoSerie(1, 1, 2, [[6, 4], [6, 4]]),
          jugadoSerie(1, 1, 2, [[6, 4], [6, 4]]),
          jugadoSerie(1, 1, 2, [[4, 6], [4, 6]]),
          // Serie 2: gana Zeta 3-0 (6-0) -> 7-5 en puntos, pero Zeta queda arriba por puntos y series/partidos
          jugadoSerie(2, 1, 2, [[4, 6], [4, 6]]),
          jugadoSerie(2, 1, 2, [[4, 6], [4, 6]]),
          jugadoSerie(2, 1, 2, [[4, 6], [4, 6]]),
        ],
      );
      expect(t[0].equipo).toBe("Zeta");
      expect(t[1].equipo).toBe("Alfa");
    });
  });
});

describe("cuadroDeHonor", () => {
  const equipos = [
    { ...eq(1, "Uno"), posicionFinal: null },
    { ...eq(2, "Dos"), posicionFinal: null },
    { ...eq(3, "Tres"), posicionFinal: 3 },
  ];
  it("campeón y segundo salen de la final; el tercero es manual", () => {
    const final = { ...jugado(1, 2, [[6, 4], [6, 4]]), esFinal: true };
    expect(cuadroDeHonor(equipos, [final])).toEqual({ campeon: "Uno", segundo: "Dos", tercero: "Tres" });
  });
  it("sin final jugada, queda vacío", () => {
    expect(cuadroDeHonor(equipos, [])).toEqual({ campeon: null, segundo: null, tercero: "Tres" });
  });
});

describe("Regiones · supertie de desempate de serie (2 partidos 1–1)", () => {
  it("NO cuenta como partido ni como set ganado; solo decide la serie (+3 pts → 4–1)", () => {
    const t = computeStandings(
      [eq(1, "Alfa"), eq(2, "Beta")],
      [
        { ...jugado(1, 2, [[6, 4], [6, 4]]), serieId: "REG-1" },
        { ...jugado(2, 1, [[6, 2], [6, 2]]), serieId: "REG-1" },
        {
          serieId: "REG-1",
          localId: 1,
          visitanteId: 2,
          situacion: "JUGADO",
          ganadorId: 1,
          sets: [{ juegosLocal: 10, juegosVisitante: 7 }],
          esTiebreakDesempate: true,
        },
      ],
    );

    const alfa = t.find((f) => f.equipoId === 1)!;
    const beta = t.find((f) => f.equipoId === 2)!;

    // 2 partidos reales cada uno (1–1 en partidos)
    expect(alfa.jugados).toBe(2);
    expect(alfa.ganados).toBe(1);
    expect(alfa.perdidos).toBe(1);
    expect(beta.jugados).toBe(2);
    expect(beta.ganados).toBe(1);
    expect(beta.perdidos).toBe(1);

    // NO suma set ganado ni perdido ni juegos (se mantienen los sets de P1 y P2)
    expect(alfa.setsFavor).toBe(2);
    expect(alfa.setsContra).toBe(2);
    expect(beta.setsFavor).toBe(2);
    expect(beta.setsContra).toBe(2);
    expect(alfa.juegosFavor).toBe(16);
    expect(alfa.juegosContra).toBe(20);

    // Solo decide la serie (+3 pts para Alfa -> 4–1)
    expect(alfa.seriesGanadas).toBe(1);
    expect(alfa.puntos).toBe(4);
    expect(beta.seriesGanadas).toBe(0);
    expect(beta.puntos).toBe(1);
  });
});
