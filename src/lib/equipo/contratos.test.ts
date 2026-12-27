import { describe, expect, it } from "vitest";
import {
  armarRivalesDeMiGrupo,
  formatearHora12,
  obtenerResumenProximoYUltimo,
  ordenarRivales,
  type CategoriaConGruposEquipo,
  type MiEquipo,
  type SerieResumenEquipo,
} from "./contratos";

function crearSerie(overrides: Partial<SerieResumenEquipo>): SerieResumenEquipo {
  return {
    partidoId: 1,
    serieId: "S-1",
    categoriaId: 10,
    categoriaNombre: "6.ª",
    grupo: "A",
    multiplesGrupos: true,
    jornada: 1,
    fecha: null,
    hora: "14:00",
    cancha: "1",
    fase: "GRUPOS",
    ronda: null,
    etiqueta: null,
    situacion: "PROGRAMADO",
    localId: 100,
    localNombre: "Mi Equipo",
    localLogo: null,
    visitanteId: 200,
    visitanteNombre: "Rival A",
    visitanteLogo: null,
    reglaLocal: null,
    reglaVisitante: null,
    ganadorId: null,
    marcador: null,
    tieneTiebreakDesempate: false,
    ganadorTiebreakId: null,
    ...overrides,
  };
}

describe("formatearHora12", () => {
  it("convierte horas 24h a formato 12h legible", () => {
    expect(formatearHora12("10:30")).toBe("10:30 am");
    expect(formatearHora12("14:00")).toBe("2:00 pm");
    expect(formatearHora12("17:30")).toBe("5:30 pm");
    expect(formatearHora12("20:00")).toBe("8:00 pm");
    expect(formatearHora12("00:15")).toBe("12:15 am");
  });

  it("devuelve texto por defecto cuando no hay hora", () => {
    expect(formatearHora12(null)).toBe("Hora por confirmar");
    expect(formatearHora12("")).toBe("Hora por confirmar");
  });
});

describe("obtenerResumenProximoYUltimo", () => {
  it("elige el próximo programado más cercano y el último jugado más reciente", () => {
    const series = [
      crearSerie({ partidoId: 1, jornada: 1, situacion: "JUGADO", ganadorId: 100, marcador: "2–1" }),
      crearSerie({ partidoId: 2, jornada: 2, situacion: "WO", ganadorId: 200, marcador: "0–2" }),
      crearSerie({ partidoId: 3, jornada: 3, situacion: "PROGRAMADO", hora: "17:30", visitanteId: 300 }),
      crearSerie({ partidoId: 4, jornada: 4, situacion: "PROGRAMADO", hora: "10:30", visitanteId: 400 }),
      // Serie de otros equipos: debe ignorarse
      crearSerie({ partidoId: 5, jornada: 1, localId: 500, visitanteId: 600, situacion: "PROGRAMADO" }),
    ];

    const res = obtenerResumenProximoYUltimo(series, 100);
    expect(res.proximo?.partidoId).toBe(3);
    expect(res.ultimo?.partidoId).toBe(2);
  });

  it("ignora partidos anulados y devuelve null si no hay resultados o pendientes", () => {
    const series = [
      crearSerie({ partidoId: 1, jornada: 1, situacion: "ANULADO" }),
    ];
    expect(obtenerResumenProximoYUltimo(series, 100)).toEqual({
      proximo: null,
      ultimo: null,
    });
  });

  it("incluye partidos pendientes donde el equipo entra como visitante", () => {
    const series = [
      crearSerie({
        partidoId: 9,
        jornada: 5,
        localId: 300,
        localNombre: "Rival B",
        visitanteId: 100,
        visitanteNombre: "Mi Equipo",
        situacion: "PROGRAMADO",
      }),
    ];
    expect(obtenerResumenProximoYUltimo(series, 100).proximo?.partidoId).toBe(9);
  });
});

describe("armarRivalesDeMiGrupo", () => {
  const mi = {
    id: 100,
    categoriaId: 10,
    grupo: "A",
  } as MiEquipo;

  const grupos: CategoriaConGruposEquipo[] = [
    {
      id: 10,
      nombre: "6.ª",
      codigo: "6A",
      multiplesGrupos: true,
      grupos: [
        {
          letra: "A",
          filas: [
            { equipoId: 200, nombre: "Rival 1", logoUrl: "/1.png", posicion: 1, pj: 3, pg: 3, pp: 0, sg: 1, sf: 6, sc: 0, gf: 36, gc: 10, puntos: 6, retirado: false },
            { equipoId: 100, nombre: "Mi Equipo", logoUrl: null, posicion: 2, pj: 3, pg: 2, pp: 1, sg: 1, sf: 4, sc: 2, gf: 28, gc: 18, puntos: 5, retirado: false },
            { equipoId: 300, nombre: "Rival 2", logoUrl: "/2.png", posicion: 3, pj: 0, pg: 0, pp: 0, sg: 0, sf: 0, sc: 0, gf: 0, gc: 0, puntos: 0, retirado: false },
            { equipoId: 400, nombre: "Rival Sin Cruce", logoUrl: null, posicion: 4, pj: 0, pg: 0, pp: 0, sg: 0, sf: 0, sc: 0, gf: 0, gc: 0, puntos: 0, retirado: false },
          ],
        },
        {
          letra: "B",
          filas: [
            { equipoId: 900, nombre: "Otro Grupo", logoUrl: null, posicion: 1, pj: 0, pg: 0, pp: 0, sg: 0, sf: 0, sc: 0, gf: 0, gc: 0, puntos: 0, retirado: false },
          ],
        },
      ],
    },
  ];

  const series: SerieResumenEquipo[] = [
    crearSerie({
      partidoId: 11,
      jornada: 1,
      localId: 100,
      visitanteId: 200,
      situacion: "JUGADO",
      ganadorId: 100,
      marcador: "2–1",
    }),
    crearSerie({
      partidoId: 12,
      jornada: 4,
      localId: 300,
      visitanteId: 100,
      situacion: "PROGRAMADO",
      hora: "17:30",
      cancha: "2",
    }),
    // Caso INTERIOR 1-1 resuelto por tiebreak: debe invertir marcador desde la perspectiva de mi equipo (1-1) y dar GANADO si gané el ST
    crearSerie({
      partidoId: 13,
      jornada: 2,
      localId: 500,
      visitanteId: 100,
      situacion: "JUGADO",
      ganadorId: 100,
      marcador: "1–1",
      tieneTiebreakDesempate: true,
      ganadorTiebreakId: 100,
    }),
  ];

  it("excluye al propio equipo y a equipos de otros grupos", () => {
    const rivales = armarRivalesDeMiGrupo(mi, grupos, series);
    expect(rivales.map((r) => r.equipoId)).toEqual([200, 300, 400]);
  });

  it("calcula estado GANADO, PENDIENTE y null cuando no hay cruce", () => {
    const rivales = armarRivalesDeMiGrupo(mi, grupos, series);
    const r1 = rivales.find((r) => r.equipoId === 200)!;
    const r2 = rivales.find((r) => r.equipoId === 300)!;
    const r3 = rivales.find((r) => r.equipoId === 400)!;

    expect(r1.cruceConmigo).toMatchObject({
      partidoId: 11,
      jornada: 1,
      resultado: "GANADO",
      marcador: "2–1",
    });
    expect(r2.cruceConmigo).toMatchObject({
      partidoId: 12,
      jornada: 4,
      hora: "17:30",
      cancha: "2",
      resultado: "PENDIENTE",
      marcador: null,
    });
    expect(r3.cruceConmigo).toBeNull();
  });

  it("permite ordenar rivales por próximo cruce pendiente y luego jugados/sin cruce", () => {
    const rivales = armarRivalesDeMiGrupo(mi, grupos, series);
    const porCruce = ordenarRivales(rivales, "cruce");
    expect(porCruce.map((r) => r.equipoId)).toEqual([300, 200, 400]);
  });
});
