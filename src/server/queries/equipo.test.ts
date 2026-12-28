import { describe, expect, it } from "vitest";
import {
  armarContexto,
  armarFixture,
  categoriaElegida,
  construirGrupos,
  detallarSeries,
  getRivalesDeMiGrupo,
  obtenerResumenProximoYUltimo,
  posicionDe,
  resumirSeries,
  type EquipoFila,
  type MiEquipo,
  type PartidoFila,
} from "./equipo";

const cats = [{ id: 1 }, { id: 2 }, { id: 3 }];

describe("filtro de categoría del área de equipo", () => {
  it("usa la categoría pedida si existe en la edición del equipo", () => {
    expect(categoriaElegida("2", cats, 1)).toBe(2);
  });
  it("vuelve a la categoría propia si el valor no existe, no es número o viene manipulado", () => {
    expect(categoriaElegida("99", cats, 1)).toBe(1);
    expect(categoriaElegida("abc", cats, 1)).toBe(1);
    expect(categoriaElegida(undefined, cats, 1)).toBe(1);
    expect(categoriaElegida("1; DROP TABLE", cats, 1)).toBe(1);
  });
  it("si llegan varios valores toma el primero", () => {
    expect(categoriaElegida(["3", "1"], cats, 1)).toBe(3);
  });
});

describe("posición del equipo", () => {
  const mi = { id: 20, categoriaId: 1 } as MiEquipo;
  const fila = (equipoId: number) => ({ equipoId, equipo: "x", retirado: false, jugados: 0, ganados: 0, perdidos: 0, seriesGanadas: 0, setsFavor: 0, setsContra: 0, juegosFavor: 0, juegosContra: 0, puntos: 0 });
  it("devuelve el lugar dentro de su categoría", () => {
    const tablas = [{ categoriaId: 1, filas: [fila(10), fila(20), fila(30)], honor: null }];
    expect(posicionDe(tablas, mi)).toMatchObject({ lugar: 2, de: 3 });
  });
  it("sin tabla o sin el equipo, no hay posición", () => {
    expect(posicionDe([], mi)).toBeNull();
    expect(posicionDe([{ categoriaId: 1, filas: [fila(10)], honor: null }], mi)).toBeNull();
    expect(posicionDe([{ categoriaId: 2, filas: [fila(20)], honor: null }], mi)).toBeNull();
  });
});

// ───────────────────── Series, grupos y rivales ─────────────────────

const eq = (id: number, grupo = "A"): EquipoFila => ({
  id,
  nombre: `Equipo ${id}`,
  logoUrl: id === 2 ? "/logo2.png" : null,
  categoriaId: 1,
  categoriaNombre: "7.ª",
  categoriaCodigo: "7A",
  categoriaOrden: 1,
  grupo,
  retirado: false,
});

const set = (numero: number, l: number, v: number, superTiebreak = false) => ({ numero, juegosLocal: l, juegosVisitante: v, superTiebreak });

let seq = 100;
const duelo = (over: Partial<PartidoFila>): PartidoFila => ({
  id: ++seq,
  categoriaId: 1,
  grupo: "A",
  serieId: "S1",
  ordenEnSerie: 1,
  jornada: 1,
  localId: 1,
  visitanteId: 2,
  reglaLocal: null,
  reglaVisitante: null,
  fecha: new Date("2027-02-23T00:00:00Z"),
  hora: "10:30",
  cancha: "1",
  etiqueta: null,
  fase: "GRUPOS",
  ronda: null,
  situacion: "JUGADO",
  ganadorId: null,
  sets: [],
  ...over,
});

const ganaLocal = [set(1, 6, 3), set(2, 6, 4)];
const ganaVisitante = [set(1, 3, 6), set(2, 4, 6)];

describe("series de Caracas (3 duelos)", () => {
  const ctx = armarContexto("CARACAS", [eq(1), eq(2)]);

  it("resume una serie 2–1 y marca al ganador", () => {
    const ps = [
      duelo({ id: 1, ordenEnSerie: 1, ganadorId: 1, sets: ganaLocal }),
      duelo({ id: 2, ordenEnSerie: 2, ganadorId: 2, sets: ganaVisitante }),
      duelo({ id: 3, ordenEnSerie: 3, ganadorId: 1, sets: ganaLocal }),
    ];
    const [s] = resumirSeries(ps, ctx);
    expect(s).toMatchObject({ partidoId: 1, marcador: "2–1", ganadorId: 1, situacion: "JUGADO", categoriaNombre: "7.ª" });
    expect(s!.localLogo).toBeNull();
    expect(s!.visitanteLogo).toBe("/logo2.png");
  });

  it("resume una serie 3–0", () => {
    const ps = [1, 2, 3].map((o) => duelo({ id: o, ordenEnSerie: o, ganadorId: 2, sets: ganaVisitante }));
    const [s] = resumirSeries(ps, ctx);
    expect(s).toMatchObject({ marcador: "0–3", ganadorId: 2 });
  });

  it("una serie sin jugar queda programada y sin marcador", () => {
    const ps = [1, 2, 3].map((o) => duelo({ id: o, ordenEnSerie: o, situacion: "PROGRAMADO" }));
    const [s] = resumirSeries(ps, ctx);
    expect(s).toMatchObject({ situacion: "PROGRAMADO", marcador: null, ganadorId: null });
  });
});

describe("series de Regiones (2 duelos y supertie de desempate)", () => {
  const ctx = armarContexto("INTERIOR", [eq(1), eq(2)]);

  it("2–0 define la serie sin supertie", () => {
    const ps = [
      duelo({ id: 1, ordenEnSerie: 1, hora: "17:30", ganadorId: 1, sets: ganaLocal }),
      duelo({ id: 2, ordenEnSerie: 2, hora: "17:30", ganadorId: 1, sets: ganaLocal }),
    ];
    const [s] = resumirSeries(ps, ctx);
    expect(s).toMatchObject({ marcador: "2–0", ganadorId: 1, tieneTiebreakDesempate: false });
  });

  it("1–1 con supertie: gana quien gana el supertie, el marcador sigue 1–1 y no se cuenta como duelo", () => {
    const ps = [
      duelo({ id: 1, ordenEnSerie: 1, ganadorId: 1, sets: ganaLocal }),
      duelo({ id: 2, ordenEnSerie: 2, ganadorId: 2, sets: ganaVisitante }),
      duelo({ id: 3, ordenEnSerie: 3, etiqueta: "TIEBREAK_DESEMPATE", ganadorId: 2, sets: [set(1, 8, 10, true)] }),
    ];
    const series = resumirSeries(ps, ctx);
    expect(series).toHaveLength(1);
    expect(series[0]).toMatchObject({ marcador: "1–1", ganadorId: 2, tieneTiebreakDesempate: true, ganadorTiebreakId: 2 });
    const detalle = detallarSeries(ps, ctx)[1]!;
    expect(detalle.duelos).toHaveLength(2);
    expect(detalle.tiebreakDesempate).toMatchObject({ ganadorId: 2, juegosLocal: 8, juegosVisitante: 10 });
  });

  it("1–1 sin supertie cargado queda en espera, sin ganador", () => {
    const ps = [
      duelo({ id: 1, ordenEnSerie: 1, ganadorId: 1, sets: ganaLocal }),
      duelo({ id: 2, ordenEnSerie: 2, ganadorId: 2, sets: ganaVisitante }),
    ];
    const [s] = resumirSeries(ps, ctx);
    expect(s).toMatchObject({ marcador: "1–1", ganadorId: null, situacion: "PROGRAMADO" });
  });

  it("el supertie de desempate no infla PJ, sets ni juegos en la tabla del grupo", () => {
    const ps = [
      duelo({ id: 1, ordenEnSerie: 1, ganadorId: 1, sets: ganaLocal }),
      duelo({ id: 2, ordenEnSerie: 2, ganadorId: 2, sets: ganaVisitante }),
      duelo({ id: 3, ordenEnSerie: 3, etiqueta: "TIEBREAK_DESEMPATE", ganadorId: 2, sets: [set(1, 8, 10, true)] }),
    ];
    const [cat] = construirGrupos([eq(1), eq(2)], ps);
    const [f1, f2] = [cat!.grupos[0]!.filas.find((f) => f.equipoId === 1)!, cat!.grupos[0]!.filas.find((f) => f.equipoId === 2)!];
    expect(f1.pj).toBe(2);
    expect(f2.pj).toBe(2);
    expect(f2.sg).toBe(1);
    expect(f2.puntos).toBe(1 + 3); // 1 partido ganado + serie ganada por supertie
    expect(f1.puntos).toBe(1);
    expect(f2.sf).toBe(f1.sf); // el supertie no suma sets
  });
});

describe("próximo y último partido", () => {
  const ctx = armarContexto("CARACAS", [eq(1), eq(2), eq(3)]);
  const serie = (n: number, jornada: number, rival: number, situacion: PartidoFila["situacion"], ganador: number | null) =>
    [1, 2, 3].map((o) =>
      duelo({ id: n * 10 + o, serieId: `S${n}`, ordenEnSerie: o, jornada, localId: 1, visitanteId: rival, situacion, ganadorId: ganador, sets: ganador ? ganaLocal : [] }),
    );
  const series = resumirSeries([...serie(1, 1, 2, "JUGADO", 1), ...serie(2, 2, 3, "PROGRAMADO", null), ...serie(3, 3, 2, "PROGRAMADO", null)], ctx);

  it("elige la primera serie pendiente y la última jugada", () => {
    const r = obtenerResumenProximoYUltimo(series, 1);
    expect(r.proximo?.jornada).toBe(2);
    expect(r.ultimo?.jornada).toBe(1);
  });
  it("sin partidos devuelve null", () => {
    expect(obtenerResumenProximoYUltimo([], 1)).toEqual({ proximo: null, ultimo: null });
    expect(obtenerResumenProximoYUltimo(series, 99)).toEqual({ proximo: null, ultimo: null });
  });
});

describe("rivales del grupo", () => {
  const equipos = [eq(1), eq(2), eq(3), eq(4)];
  const ctx = armarContexto("CARACAS", equipos);
  const mi = { id: 1, categoriaId: 1 } as MiEquipo;
  const trio = (n: number, rival: number, jornada: number, ganador: number | null, local = 1) =>
    [1, 2, 3].map((o) =>
      duelo({
        id: n * 10 + o,
        serieId: `S${n}`,
        ordenEnSerie: o,
        jornada,
        localId: local,
        visitanteId: rival,
        situacion: ganador ? "JUGADO" : "PROGRAMADO",
        ganadorId: ganador,
        sets: ganador ? (ganador === local ? ganaLocal : ganaVisitante) : [],
      }),
    );
  const ps = [...trio(1, 2, 1, 1), ...trio(2, 3, 2, 3), ...trio(3, 4, 3, null)];
  const grupos = construirGrupos(equipos, ps);
  const series = resumirSeries(ps, ctx);
  const rivales = getRivalesDeMiGrupo(mi, grupos, series);

  it("excluye a mi equipo y trae a los demás", () => {
    expect(rivales.map((r) => r.equipoId).sort()).toEqual([2, 3, 4]);
  });
  it("marca GANADO, PERDIDO y PENDIENTE desde mi punto de vista", () => {
    const por = Object.fromEntries(rivales.map((r) => [r.equipoId, r.cruceConmigo]));
    expect(por[2]).toMatchObject({ resultado: "GANADO", marcador: "3–0" });
    expect(por[3]).toMatchObject({ resultado: "PERDIDO", marcador: "0–3" });
    expect(por[4]).toMatchObject({ resultado: "PENDIENTE", marcador: null });
  });
  it("si mi equipo no está en los grupos, no hay rivales", () => {
    expect(getRivalesDeMiGrupo({ id: 99, categoriaId: 1 } as MiEquipo, grupos, series)).toEqual([]);
  });
});

describe("partido con rival por definir", () => {
  const ctx = armarContexto("CARACAS", [eq(1), eq(2)]);
  const p = [1, 2, 3].map((o) =>
    duelo({
      id: o,
      serieId: "SF1",
      ordenEnSerie: o,
      fase: "ELIMINATORIA",
      ronda: "SEMIFINAL",
      etiqueta: "Semifinal 1",
      jornada: 5,
      localId: null,
      visitanteId: 2,
      reglaLocal: "POS:A:1",
      situacion: "PROGRAMADO",
    }),
  );
  it("conserva la regla y no inventa un equipo local", () => {
    const [s] = resumirSeries(p, ctx);
    expect(s).toMatchObject({ localId: null, localNombre: null, reglaLocal: "POS:A:1", fase: "ELIMINATORIA", ronda: "SEMIFINAL" });
  });
  it("en el fixture del rival aparece la regla como nombre", () => {
    const fx = armarFixture(resumirSeries(p, ctx));
    expect(fx[2]![0]).toMatchObject({ rivalNombre: "1.º", resultado: "PENDIENTE" });
    expect(fx[1]).toBeUndefined();
  });
});
