import { describe, expect, it } from "vitest";
import { computeStandings } from "@/server/services/standings";
import type { SerieTorneo } from "./tipos";
import {
  calcularCapacidadHorarios,
  calcularTablaExplicada,
  calcularVistaPreviaGrupos,
  detectarConflictosEnGrilla,
  equiposParticipantesDeSeries,
  evaluarImpactoCascada,
  mayorRondaElegible,
  obtenerCorteClasificacion,
  obtenerJugadoresUsadosEnOtrosDuelos,
  resumirSerie,
  sugerirCrucesEliminatoria,
  validarIntercambioCruceMismaJornada,
  validarMarcadorUI,
} from "./utilidades";

const makeSerie = (overrides: Partial<SerieTorneo> = {}): SerieTorneo => ({
  id: overrides.id ?? "s1",
  edicionId: 1,
  categoriaId: 1,
  categoriaNombre: "7.ª",
  fase: "GRUPOS",
  grupo: "A",
  jornada: 1,
  ronda: null,
  etiquetaLlave: null,
  siguienteSerieId: null,
  slotSiguiente: null,
  versionLlave: 1,
  estadoLlave: "OFICIAL",
  esVigente: true,
  local: { id: 1, nombre: "Eq A" },
  visitante: { id: 2, nombre: "Eq B" },
  bloqueHorarioId: 10,
  fecha: "2026-12-19",
  horaInicio: "10:30",
  horaFin: "14:00",
  cancha: "Cancha 1",
  duelos: [
    { id: 101, orden: 1, horaEstimada: "10:30", situacion: "PROGRAMADO", ganadorId: null, sets: [], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
    { id: 102, orden: 2, horaEstimada: "11:40", situacion: "PROGRAMADO", ganadorId: null, sets: [], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
    { id: 103, orden: 3, horaEstimada: "12:50", situacion: "PROGRAMADO", ganadorId: null, sets: [], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
  ],
  estadoConflicto: "NINGUNO",
  ...overrides,
});

describe("utilidades · puntuación LEP y paridad exacta con standings.ts", () => {
  it("serie 6–0 (3 duelos a 0) otorga 6 pts al ganador y 0 al perdedor", () => {
    const s = makeSerie({
      duelos: [
        { id: 1, orden: 1, horaEstimada: "10:30", situacion: "JUGADO", ganadorId: 1, sets: [{ local: 6, visitante: 2 }, { local: 6, visitante: 3 }], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
        { id: 2, orden: 2, horaEstimada: "11:40", situacion: "JUGADO", ganadorId: 1, sets: [{ local: 6, visitante: 4 }, { local: 6, visitante: 1 }], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
        { id: 3, orden: 3, horaEstimada: "12:50", situacion: "JUGADO", ganadorId: 1, sets: [{ local: 7, visitante: 5 }, { local: 6, visitante: 4 }], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
      ],
    });
    const res = resumirSerie(s);
    expect(res.puntosLocal).toBe(6);
    expect(res.puntosVisitante).toBe(0);
    expect(res.ganadorSerieId).toBe(1);
    expect(res.marcadorTexto).toBe("6–0");
  });

  it("serie 5–1 (2 duelos a 1) otorga 5 pts al ganador y 1 al perdedor", () => {
    const s = makeSerie({
      duelos: [
        { id: 1, orden: 1, horaEstimada: "10:30", situacion: "JUGADO", ganadorId: 1, sets: [{ local: 6, visitante: 2 }, { local: 6, visitante: 2 }], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
        { id: 2, orden: 2, horaEstimada: "11:40", situacion: "JUGADO", ganadorId: 2, sets: [{ local: 4, visitante: 6 }, { local: 3, visitante: 6 }], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
        { id: 3, orden: 3, horaEstimada: "12:50", situacion: "JUGADO", ganadorId: 1, sets: [{ local: 6, visitante: 4 }, { local: 4, visitante: 6 }, { local: 10, visitante: 7 }], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
      ],
    });
    const res = resumirSerie(s);
    expect(res.puntosLocal).toBe(5);
    expect(res.puntosVisitante).toBe(1);
    expect(res.ganadorSerieId).toBe(1);
    expect(res.marcadorTexto).toBe("5–1");
  });

  it("W.O. suma 2–0 en sets únicamente (0 juegos al diferencial) con paridad en standings.ts", () => {
    const equipos = [
      { id: 1, nombre: "Alpha" },
      { id: 2, nombre: "Beta" },
    ];
    const partidos = [
      { localId: 1, visitanteId: 2, serieId: "S1", situacion: "WO" as const, ganadorId: 1, sets: [] },
      { localId: 1, visitanteId: 2, serieId: "S1", situacion: "JUGADO" as const, ganadorId: 1, sets: [{ local: 6, visitante: 3 }, { local: 6, visitante: 4 }] },
      { localId: 1, visitanteId: 2, serieId: "S1", situacion: "JUGADO" as const, ganadorId: 2, sets: [{ local: 2, visitante: 6 }, { local: 3, visitante: 6 }] },
    ];

    const ui = calcularTablaExplicada(equipos, partidos);
    const srv = computeStandings(
      equipos,
      partidos.map((p) => ({
        localId: p.localId,
        visitanteId: p.visitanteId,
        serieId: p.serieId,
        situacion: p.situacion,
        ganadorId: p.ganadorId,
        sets: p.sets.map((s) => ({ juegosLocal: s.local, juegosVisitante: s.visitante })),
      })),
    );

    expect(ui.map((f) => f.equipoId)).toEqual(srv.map((f) => f.equipoId));
    expect(ui[0].puntos).toBe(5);
    expect(ui[0].sf).toBe(4); // 2 (WO) + 2 (JUGADO)
    expect(ui[0].sc).toBe(2);
    expect(ui[0].gf).toBe(17); // 0 (WO) + 12 + 5
    expect(ui[0].gc).toBe(19); // 0 (WO) + 7 + 12
    expect(ui[0].gf).toBe(srv[0].juegosFavor);
    expect(ui[0].gc).toBe(srv[0].juegosContra);
    expect(ui[0].sf).toBe(srv[0].setsFavor);
    expect(ui[0].sc).toBe(srv[0].setsContra);
    expect(ui[1].puntos).toBe(1);
    expect(ui[0].desempateAplicado).toBeNull();
  });

  it("resuelve desempate por criterio 2 (SG) → 3 (PG−PP) → 4 (SF−SC) → 5 (GF−GC) → 7 (alfabético)", () => {
    // Criterio 4: SF−SC (ambos 1 serie, 6 pts, 1 SG, 0 PG−PP)
    const equipos = [
      { id: 1, nombre: "Norte" },
      { id: 2, nombre: "Sur" },
    ];
    const partidos = [
      { localId: 1, visitanteId: 3, serieId: "A", situacion: "JUGADO" as const, ganadorId: 1, sets: [{ local: 6, visitante: 4 }, { local: 6, visitante: 4 }] },
      { localId: 1, visitanteId: 3, serieId: "A", situacion: "JUGADO" as const, ganadorId: 1, sets: [{ local: 6, visitante: 4 }, { local: 6, visitante: 4 }] },
      { localId: 1, visitanteId: 3, serieId: "A", situacion: "JUGADO" as const, ganadorId: 3, sets: [{ local: 6, visitante: 4 }, { local: 2, visitante: 6 }, { local: 7, visitante: 10 }] },
      { localId: 2, visitanteId: 4, serieId: "B", situacion: "JUGADO" as const, ganadorId: 2, sets: [{ local: 6, visitante: 4 }, { local: 4, visitante: 6 }, { local: 10, visitante: 8 }] },
      { localId: 2, visitanteId: 4, serieId: "B", situacion: "JUGADO" as const, ganadorId: 2, sets: [{ local: 6, visitante: 4 }, { local: 4, visitante: 6 }, { local: 10, visitante: 8 }] },
      { localId: 2, visitanteId: 4, serieId: "B", situacion: "JUGADO" as const, ganadorId: 4, sets: [{ local: 2, visitante: 6 }, { local: 2, visitante: 6 }] },
    ];
    const tabla = calcularTablaExplicada(
      [...equipos, { id: 3, nombre: "Este" }, { id: 4, nombre: "Oeste" }],
      partidos,
    );
    expect(tabla[0].equipoId).toBe(1);
    expect(tabla[1].equipoId).toBe(2);
    expect(tabla[0].desempateAplicado?.criterio).toBe(4);
    expect(tabla[1].desempateAplicado?.criterio).toBe(4);

    // Criterio 7 (alfabético) cuando todo es idéntico
    const alfa = calcularTablaExplicada(
      [
        { id: 10, nombre: "Zeta" },
        { id: 11, nombre: "Alfa" },
      ],
      [
        { localId: 10, visitanteId: 11, serieId: "X", situacion: "JUGADO", ganadorId: 10, sets: [{ local: 6, visitante: 4 }, { local: 6, visitante: 4 }] },
        { localId: 10, visitanteId: 11, serieId: "X", situacion: "JUGADO", ganadorId: 11, sets: [{ local: 4, visitante: 6 }, { local: 4, visitante: 6 }] },
      ],
    );
    expect(alfa[0].equipo).toBe("Alfa");
    expect(alfa[1].equipo).toBe("Zeta");
    expect(alfa[0].desempateAplicado?.criterio).toBe(7);
  });

  it("resuelve triple empate con mini-tabla H2H (series → partidos) con paridad en standings.ts", () => {
    const equipos = [
      { id: 1, nombre: "Uno" },
      { id: 2, nombre: "Dos" },
      { id: 3, nombre: "Tres" },
      { id: 4, nombre: "RivalExterno" },
    ];
    // Todos en {1,2,3} terminan con 6 pts, 1 SG, PG=2 PP=1 (o igual SF-SC, GF-GC).
    // Hacemos que 1, 2 y 3 empaten exactamente en criterios 1-5:
    //  - 1 le gana serie a 2 (2-0) → 1 serie H2H
    //  - 2 le gana serie a 3 (2-0) → 1 serie H2H
    //  - 3 le gana serie a 1 (2-0) → 1 serie H2H
    //  Para diferenciar por H2H partidos (criterio 6): 1 gana 2 partidos vs 2, 2 gana 2 vs 3,
    //  y en el cruce 3 vs 1, 3 gana 2-1 pero pierde menos — así comprobamos paridad exacta con computeStandings.
    const set64 = [{ local: 6, visitante: 4 }, { local: 6, visitante: 4 }];
    const set46 = [{ local: 4, visitante: 6 }, { local: 4, visitante: 6 }];
    const partidos = [
      // Serie A: 1 vs 2 → 1 gana 5-1 (2-1 en duelos, difSets= +2, difJuegos= +8)
      { localId: 1, visitanteId: 2, serieId: "S12", situacion: "JUGADO" as const, ganadorId: 1, sets: set64 },
      { localId: 1, visitanteId: 2, serieId: "S12", situacion: "JUGADO" as const, ganadorId: 1, sets: set64 },
      { localId: 1, visitanteId: 2, serieId: "S12", situacion: "JUGADO" as const, ganadorId: 2, sets: set46 },
      // Serie B: 2 vs 3 → 2 gana 5-1
      { localId: 2, visitanteId: 3, serieId: "S23", situacion: "JUGADO" as const, ganadorId: 2, sets: set64 },
      { localId: 2, visitanteId: 3, serieId: "S23", situacion: "JUGADO" as const, ganadorId: 2, sets: set64 },
      { localId: 2, visitanteId: 3, serieId: "S23", situacion: "JUGADO" as const, ganadorId: 3, sets: set46 },
      // Serie C: 3 vs 1 → 3 gana 5-1
      { localId: 3, visitanteId: 1, serieId: "S31", situacion: "JUGADO" as const, ganadorId: 3, sets: set64 },
      { localId: 3, visitanteId: 1, serieId: "S31", situacion: "JUGADO" as const, ganadorId: 3, sets: set64 },
      { localId: 3, visitanteId: 1, serieId: "S31", situacion: "JUGADO" as const, ganadorId: 1, sets: set46 },
    ];

    const ui = calcularTablaExplicada(equipos, partidos);
    const srv = computeStandings(
      equipos,
      partidos.map((p) => ({
        localId: p.localId,
        visitanteId: p.visitanteId,
        serieId: p.serieId,
        situacion: p.situacion,
        ganadorId: p.ganadorId,
        sets: p.sets.map((s) => ({ juegosLocal: s.local, juegosVisitante: s.visitante })),
      })),
    );

    expect(ui.map((f) => f.equipoId)).toEqual(srv.map((f) => f.equipoId));
    const empatados = ui.slice(0, 3);
    expect(empatados.every((f) => f.puntos === 6)).toBe(true);
    expect(empatados.every((f) => f.desempateAplicado?.esTripleOMas === true)).toBe(true);
  });

  it("define corte referencial: top 4 con 1 grupo y top 2 con 2+ grupos", () => {
    expect(obtenerCorteClasificacion(1)).toBe(4);
    expect(obtenerCorteClasificacion(2)).toBe(2);
    expect(obtenerCorteClasificacion(3)).toBe(2);
  });
});

describe("utilidades · grupos (5A), horarios (5B), marcador y eliminatorias (5D)", () => {
  it("calcula vista previa de grupos con avisos de impar y jornadas", () => {
    const ok = calcularVistaPreviaGrupos(8, 2, 3);
    expect(ok.repartoTexto).toBe("A:4 · B:4");
    expect(ok.seriesTotal).toBe(12);
    expect(ok.partidosTotal).toBe(36);
    expect(ok.hayImpar).toBe(false);
    expect(ok.alertaJornadas).toBe("EXACTA");

    const impar = calcularVistaPreviaGrupos(5, 1, 3);
    expect(impar.hayImpar).toBe(true);
    expect(impar.alertaJornadas).toBe("MENOR");
  });

  it("valida intercambio de cruces solo en la misma jornada sin duplicados", () => {
    const s1 = makeSerie({ id: "s1", jornada: 1, local: { id: 1, nombre: "E1" }, visitante: { id: 2, nombre: "E2" } });
    const s2 = makeSerie({ id: "s2", jornada: 1, local: { id: 3, nombre: "E3" }, visitante: { id: 4, nombre: "E4" } });
    const s3 = makeSerie({ id: "s3", jornada: 2, local: { id: 1, nombre: "E1" }, visitante: { id: 3, nombre: "E3" } });

    const ok = validarIntercambioCruceMismaJornada([s1, s2, s3], "s1", "LOCAL", "s2", "VISITANTE");
    expect(ok.ok).toBe(true);

    const malJornada = validarIntercambioCruceMismaJornada([s1, s2, s3], "s1", "LOCAL", "s3", "LOCAL");
    expect(malJornada.ok).toBe(false);
  });

  it("calcula capacidad de horarios y detecta solapamientos de cancha y equipo", () => {
    const cap = calcularCapacidadHorarios(
      {
        horaInicio: "10:30",
        horaFin: "21:00",
        numCanchas: 6,
        duracionSerieMin: 210,
        duracionPartidoMin: 70,
        fechasPorJornada: [
          { jornada: 1, fecha: "2026-12-19" },
          { jornada: 2, fecha: "2026-12-20" },
        ],
      },
      33,
    );
    expect(cap.bloquesPorDia).toBe(3);
    expect(cap.seriesPorDia).toBe(18);
    expect(cap.partidosPorDia).toBe(54);
    expect(cap.capacidadTotal).toBe(36);
    expect(cap.suficiente).toBe(true);
    expect(cap.holgura).toBe(3);

    const a = makeSerie({ id: "a", bloqueHorarioId: 10, cancha: "Cancha 1", local: { id: 1, nombre: "E1" }, visitante: { id: 2, nombre: "E2" } });
    const b = makeSerie({ id: "b", bloqueHorarioId: 10, cancha: "Cancha 1", local: { id: 3, nombre: "E3" }, visitante: { id: 4, nombre: "E4" } });
    const c = makeSerie({ id: "c", bloqueHorarioId: 10, cancha: "Cancha 2", local: { id: 1, nombre: "E1" }, visitante: { id: 5, nombre: "E5" } });

    const conflictos = detectarConflictosEnGrilla([a, b, c]);
    expect(conflictos.get("a")?.some((x) => x.tipo === "CANCHA_OCUPADA")).toBe(true);
    expect(conflictos.get("a")?.some((x) => x.tipo === "EQUIPO_OCUPADO")).toBe(true);
    expect(conflictos.get("c")?.some((x) => x.tipo === "EQUIPO_OCUPADO")).toBe(true);
  });

  it("valida marcador de pádel (STB solo con 1–1 y W.O. sin juegos)", () => {
    expect(
      validarMarcadorUI({
        sets: [{ local: 6, visitante: 4 }, { local: 6, visitante: 3 }],
        esWO: false,
        ganadorWOId: null,
        localId: 1,
        visitanteId: 2,
      }).ok,
    ).toBe(true);

    expect(
      validarMarcadorUI({
        sets: [{ local: 6, visitante: 4 }, { local: 6, visitante: 3 }, { local: 10, visitante: 7 }],
        esWO: false,
        ganadorWOId: null,
        localId: 1,
        visitanteId: 2,
      }).ok,
    ).toBe(false);

    expect(
      validarMarcadorUI({
        sets: [{ local: 6, visitante: 4 }, { local: 4, visitante: 6 }, { local: 10, visitante: 8 }],
        esWO: false,
        ganadorWOId: null,
        localId: 1,
        visitanteId: 2,
      }).ok,
    ).toBe(true);

    const wo = validarMarcadorUI({
      sets: [],
      esWO: true,
      ganadorWOId: 2,
      localId: 1,
      visitanteId: 2,
    });
    expect(wo).toEqual({
      ok: true,
      situacion: "WO",
      ganadorId: 2,
      setsLocal: 0,
      setsVisitante: 2,
    });
  });

  it("bloquea repetición de jugador entre duelos de la misma serie", () => {
    const s = makeSerie({
      duelos: [
        { id: 1, orden: 1, horaEstimada: "10:30", situacion: "PROGRAMADO", ganadorId: null, sets: [], jugadoresLocalIds: [50, 51], jugadoresVisitanteIds: [60, 61] },
        { id: 2, orden: 2, horaEstimada: "11:40", situacion: "PROGRAMADO", ganadorId: null, sets: [], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
        { id: 3, orden: 3, horaEstimada: "12:50", situacion: "PROGRAMADO", ganadorId: null, sets: [], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
      ],
    });
    const usadosEnD2 = obtenerJugadoresUsadosEnOtrosDuelos(s, 2);
    expect(usadosEnD2.get(50)).toBe(1);
    expect(usadosEnD2.get(61)).toBe(1);
    expect(usadosEnD2.has(99)).toBe(false);
  });

  it("sugiere cruces cruzados A/B y detecta impacto en cascada en eliminatorias", () => {
    const fila = (id: number, nombre: string, pos: number) => ({
      equipoId: id,
      equipo: nombre,
      grupo: "A",
      retirado: false,
      pj: 0, pg: 0, pp: 0, difPartidos: 0, sg: 0, sf: 0, sc: 0, difSets: 0, gf: 0, gc: 0, difJuegos: 0, puntos: 0,
      posicion: pos,
      desempateAplicado: null,
    });
    const sug = sugerirCrucesEliminatoria({
      ronda: "SEMIFINAL",
      tablasPorGrupo: {
        A: [fila(1, "A1", 1), fila(2, "A2", 2)],
        B: [fila(3, "B1", 1), fila(4, "B2", 2)],
      },
      rankingGeneral: [fila(1, "A1", 1), fila(3, "B1", 2), fila(2, "A2", 3), fila(4, "B2", 4)],
    });
    expect(sug.ok).toBe(true);
    if (sug.ok) {
      expect(sug.esCruzado).toBe(true);
      expect(sug.cruces[0].local.id).toBe(1);
      expect(sug.cruces[0].visitante.id).toBe(4);
      expect(sug.cruces[1].local.id).toBe(3);
      expect(sug.cruces[1].visitante.id).toBe(2);
    }

    const qf1 = makeSerie({
      id: "qf1",
      fase: "ELIMINATORIA",
      ronda: "CUARTOS",
      etiquetaLlave: "QF1",
      siguienteSerieId: "sf1",
      duelos: [
        { id: 1, orden: 1, horaEstimada: "10:30", situacion: "JUGADO", ganadorId: 1, sets: [{ local: 6, visitante: 2 }, { local: 6, visitante: 2 }], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
        { id: 2, orden: 2, horaEstimada: "11:40", situacion: "JUGADO", ganadorId: 1, sets: [{ local: 6, visitante: 2 }, { local: 6, visitante: 2 }], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
        { id: 3, orden: 3, horaEstimada: "12:50", situacion: "PROGRAMADO", ganadorId: null, sets: [], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
      ],
    });
    const sf1 = makeSerie({
      id: "sf1",
      fase: "ELIMINATORIA",
      ronda: "SEMIFINAL",
      etiquetaLlave: "SF1",
      siguienteSerieId: "final",
      duelos: [
        { id: 4, orden: 1, horaEstimada: "14:00", situacion: "JUGADO", ganadorId: 1, sets: [{ local: 6, visitante: 3 }, { local: 6, visitante: 3 }], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
        { id: 5, orden: 2, horaEstimada: "15:10", situacion: "PROGRAMADO", ganadorId: null, sets: [], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
        { id: 6, orden: 3, horaEstimada: "16:20", situacion: "PROGRAMADO", ganadorId: null, sets: [], jugadoresLocalIds: [], jugadoresVisitanteIds: [] },
      ],
    });
    const final = makeSerie({
      id: "final",
      fase: "ELIMINATORIA",
      ronda: "FINAL",
      etiquetaLlave: "FINAL",
    });

    const impacto = evaluarImpactoCascada([qf1, sf1, final], "qf1", 2);
    expect(impacto.requiereCascada).toBe(true);
    expect(impacto.nodosAfectados.map((n) => n.serieId)).toEqual(["sf1", "final"]);
  });

  it("selecciona la mayor ronda elegible y filtra equipos participantes de series (5C↔5D)", () => {
    expect(mayorRondaElegible(8)).toBe("CUARTOS");
    expect(mayorRondaElegible(6)).toBe("SEMIFINAL");
    expect(mayorRondaElegible(3)).toBe("FINAL");
    expect(mayorRondaElegible(1)).toBe("FINAL");

    const s = makeSerie({
      local: { id: 1, nombre: "Alpha" },
      visitante: { id: 2, nombre: "Beta" },
    });
    const participantes = equiposParticipantesDeSeries(
      [s],
      [
        { id: 1, nombre: "Alpha" },
        { id: 2, nombre: "Beta" },
        { id: 99, nombre: "SinPartidos" },
      ],
    );
    expect(participantes.map((e) => e.id)).toEqual([1, 2]);
  });
});
