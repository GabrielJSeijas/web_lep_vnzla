import { describe, expect, it } from "vitest";
import {
  calcularHorasSerie,
  detectarConflictoHorario,
  detectarConflictoSerie,
  planificarAsignacionBloques,
  planificarAsignacionSeries,
  type OcupacionPartido,
} from "./bloques-horarios";

describe("RF-03 · Motor de bloques horarios y anti-choques", () => {
  const existentes: OcupacionPartido[] = [
    { id: 1, bloqueHorarioId: 10, cancha: "Cancha 1", localId: 100, visitanteId: 101, esVigente: true },
    { id: 2, bloqueHorarioId: 10, cancha: "Cancha 2", localId: 102, visitanteId: 103, esVigente: false }, // archivado
  ];

  it("rechaza cancha + bloque duplicado", () => {
    const c = detectarConflictoHorario(
      { id: 9, localId: 200, visitanteId: 201 },
      10,
      "cancha 1",
      existentes,
    );
    expect(c?.tipo).toBe("CANCHA_OCUPADA");
  });

  it("rechaza equipo + bloque duplicado en otra cancha", () => {
    const c = detectarConflictoHorario(
      { id: 9, localId: 100, visitanteId: 201 },
      10,
      "Cancha 3",
      existentes,
    );
    expect(c?.tipo).toBe("EQUIPO_OCUPADO");
  });

  it("ignora partidos archivados (esVigente = false)", () => {
    const c = detectarConflictoHorario(
      { id: 9, localId: 102, visitanteId: 201 },
      10,
      "Cancha 2",
      existentes,
    );
    expect(c).toBeNull();
  });

  it("planifica partidos automáticamente sin choques respetando partidosPorBloque", () => {
    const partidos = [
      { id: 1, jornada: 1, localId: 1, visitanteId: 2 },
      { id: 2, jornada: 1, localId: 3, visitanteId: 4 },
      { id: 3, jornada: 1, localId: 1, visitanteId: 3 }, // equipo 1 y 3 ya jugaron en bloque 1
    ];
    const bloques = [
      { id: 1, jornada: 1, partidosPorBloque: 2, orden: 1 },
      { id: 2, jornada: 1, partidosPorBloque: 2, orden: 2 },
    ];
    const res = planificarAsignacionBloques(partidos, bloques, ["C1", "C2"]);
    expect(res.sinAsignar).toEqual([]);
    expect(res.asignaciones).toHaveLength(3);
    // Partido 3 debe caer en el bloque 2 para no chocar con equipos 1 ni 3
    expect(res.asignaciones.find((a) => a.partidoId === 3)?.bloqueHorarioId).toBe(2);
  });

  it("calcula horas escalonadas para D1/D2/D3 dentro de una serie", () => {
    expect(calcularHorasSerie("10:30", 70, 1)).toBe("10:30");
    expect(calcularHorasSerie("10:30", 70, 2)).toBe("11:40");
    expect(calcularHorasSerie("10:30", 70, 3)).toBe("12:50");
  });

  it("ignora duelos hermanos de la misma serie al detectar conflictos", () => {
    const conSerie: OcupacionPartido[] = [
      { id: 101, serieId: "s1", bloqueHorarioId: 10, cancha: "Cancha 1", localId: 1, visitanteId: 2, esVigente: true },
    ];
    expect(
      detectarConflictoSerie({ id: 102, serieId: "s1", localId: 1, visitanteId: 2 }, 10, "Cancha 1", conSerie),
    ).toBeNull();
    expect(
      detectarConflictoSerie({ id: 201, serieId: "s2", localId: 3, visitanteId: 4 }, 10, "Cancha 1", conSerie)?.tipo,
    ).toBe("CANCHA_OCUPADA");
  });

  it("planifica series completas compartiendo bloque y cancha con horas escalonadas", () => {
    const series = [
      {
        serieId: "s1",
        jornada: 1,
        localId: 1,
        visitanteId: 2,
        duelos: [
          { id: 11, ordenEnSerie: 1 },
          { id: 12, ordenEnSerie: 2 },
          { id: 13, ordenEnSerie: 3 },
        ],
      },
      {
        serieId: "s2",
        jornada: 1,
        localId: 3,
        visitanteId: 4,
        duelos: [
          { id: 21, ordenEnSerie: 1 },
          { id: 22, ordenEnSerie: 2 },
          { id: 23, ordenEnSerie: 3 },
        ],
      },
    ];
    const bloques = [{ id: 1, jornada: 1, partidosPorBloque: 2, orden: 1 }];
    const horasPorBloque = new Map([[1, "10:30"]]);
    const res = planificarAsignacionSeries(series, bloques, ["Cancha 1", "Cancha 2"], [], {
      horasPorBloque,
      duracionPartidoMin: 70,
    });
    expect(res.sinAsignar).toEqual([]);
    expect(res.asignaciones).toHaveLength(2);
    expect(res.asignaciones[0].cancha).toBe("Cancha 1");
    expect(res.asignaciones[1].cancha).toBe("Cancha 2");
    expect(res.asignaciones[0].duelos.map((d) => d.hora)).toEqual(["10:30", "11:40", "12:50"]);
  });
});
