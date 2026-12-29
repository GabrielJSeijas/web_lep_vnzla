import "server-only";

// ───────────────────────── Reglas de puntuación ─────────────────────────
// Reglas oficiales LEP (por serie de 3 partidos):
// - Partido ganado: 1 pt | Serie ganada: +3 pts (jornada: 6-0 o 5-1).
export const PUNTOS_PARTIDO_GANADO = 1;
export const PUNTOS_SERIE_GANADA = 3;
export const PUNTOS_VICTORIA = 2;
export const PUNTOS_DERROTA = 1;
/** Puntos de quien NO se presenta en un W.O. (el que se presenta suma PUNTOS_VICTORIA). */
export const PUNTOS_WO = 0;
/**
 * Modos soportados para W.O. (DEC-02 / D-05):
 * - "SETS_2_0": suma solo 2-0 en sets sin alterar los juegos de la tabla (oficial).
 * - "GAMES_6_0": suma 6-0 / 6-0 (12 juegos y 2 sets a favor para el ganador).
 */
export type ModoWO = "GAMES_6_0" | "SETS_2_0";
export const MODO_WO_POR_DEFECTO: ModoWO = "SETS_2_0";

export function calcularMarcadorWO(modo: ModoWO = MODO_WO_POR_DEFECTO) {
  if (modo === "GAMES_6_0") {
    return { setsGanador: 2, setsPerdedor: 0, juegosGanador: 12, juegosPerdedor: 0 };
  }
  return { setsGanador: 2, setsPerdedor: 0, juegosGanador: 0, juegosPerdedor: 0 };
}

/** Marcador técnico que se anota por un W.O.: sets para el presente y para el ausente. */
export const MARCADOR_WO = { setsGanador: 2, setsPerdedor: 0 } as const;
/** Orden de desempate oficial LEP, después de los puntos. */
export const DESEMPATE = [
  "seriesGanadas",
  "diferenciaPartidos",
  "diferenciaSets",
  "diferenciaJuegos",
  "enfrentamientoDirecto",
] as const;

export type EquipoTabla = {
  id: number;
  nombre: string;
  retirado?: boolean;
};

export type PartidoTabla = {
  localId: number;
  visitanteId: number;
  jornada?: number;
  serieId?: string | number;
  situacion: "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";
  ganadorId: number | null;
  sets: { juegosLocal: number; juegosVisitante: number }[];
  /** Tie-break de desempate en Regiones (serie de 2 empatada 1–1): suma 1 set y decide la serie, NO cuenta como partido. */
  esTiebreakDesempate?: boolean;
};

/** 1 Pts · 2 SG · 3 PG−PP · 4 SF−SC · 5 GF−GC · 6 Enfrentamiento directo · 7 Alfabético */
export type CriterioDesempate = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type DesempateExplicado = {
  criterio: CriterioDesempate;
  titulo: string;
  detalle: string;
  rivales: string[];
  esTripleOMas: boolean;
};

export type FilaTabla = {
  equipoId: number;
  equipo: string;
  retirado: boolean;
  jugados: number;
  ganados: number;
  perdidos: number;
  seriesGanadas: number;
  setsFavor: number;
  setsContra: number;
  juegosFavor: number;
  juegosContra: number;
  puntos: number;
  /** Criterio de desempate oficial (2–7) cuando el equipo empata en puntos con uno o más rivales. */
  desempateAplicado?: DesempateExplicado | null;
};

type Resultado = {
  ganador: number;
  perdedor: number;
  setsGanador: number;
  setsPerdedor: number;
  juegosGanador: number;
  juegosPerdedor: number;
  wo: boolean;
};

/** Quién ganó y con cuántos sets/juegos. Devuelve null si el partido no cuenta. */
function resolver(p: PartidoTabla, modoWO: ModoWO = MODO_WO_POR_DEFECTO): Resultado | null {
  if (p.situacion === "WO") {
    if (p.ganadorId === null) return null;
    const perdedor = p.ganadorId === p.localId ? p.visitanteId : p.localId;
    return { ganador: p.ganadorId, perdedor, wo: true, ...calcularMarcadorWO(modoWO) };
  }
  if (p.situacion !== "JUGADO") return null; // PROGRAMADO y ANULADO no cuentan

  const local = p.sets.filter((s) => s.juegosLocal > s.juegosVisitante).length;
  const visitante = p.sets.filter((s) => s.juegosVisitante > s.juegosLocal).length;
  const juegosLocal = p.sets.reduce((acc, s) => acc + s.juegosLocal, 0);
  const juegosVisitante = p.sets.reduce((acc, s) => acc + s.juegosVisitante, 0);
  const ganador =
    p.ganadorId ?? (local > visitante ? p.localId : visitante > local ? p.visitanteId : null);
  if (ganador === null) return null;
  const gana = ganador === p.localId;
  return {
    ganador,
    perdedor: gana ? p.visitanteId : p.localId,
    setsGanador: gana ? local : visitante,
    setsPerdedor: gana ? visitante : local,
    juegosGanador: gana ? juegosLocal : juegosVisitante,
    juegosPerdedor: gana ? juegosVisitante : juegosLocal,
    wo: false,
  };
}

/** Recalcula la tabla completa desde cero. Todos los equipos aparecen, aunque no hayan jugado. */
export function computeStandings(
  equipos: EquipoTabla[],
  partidos: PartidoTabla[],
  opciones?: { modoWO?: ModoWO },
): FilaTabla[] {
  const modoWO = opciones?.modoWO ?? MODO_WO_POR_DEFECTO;
  const filas = new Map<number, FilaTabla>(
    equipos.map((e) => [
      e.id,
      {
        equipoId: e.id,
        equipo: e.nombre,
        retirado: e.retirado ?? false,
        jugados: 0,
        ganados: 0,
        perdidos: 0,
        seriesGanadas: 0,
        setsFavor: 0,
        setsContra: 0,
        juegosFavor: 0,
        juegosContra: 0,
        puntos: 0,
      },
    ]),
  );
  // victorias[a][b] = veces que a le ganó un partido a b (enfrentamiento directo)
  const victorias = new Map<number, Map<number, number>>();
  // victoriasSeries[a][b] = veces que a le ganó una serie a b (enfrentamiento directo)
  const victoriasSeries = new Map<number, Map<number, number>>();
  // Agrupación por serie cuando los partidos incluyen serieId o jornada
  const series = new Map<
    string,
    { a: number; b: number; winsA: number; winsB: number; tiebreakGanador: number | null }
  >();

  const sumarMapa = (mapa: Map<number, Map<number, number>>, ganador: number, perdedor: number) => {
    const m = mapa.get(ganador) ?? new Map<number, number>();
    m.set(perdedor, (m.get(perdedor) ?? 0) + 1);
    mapa.set(ganador, m);
  };

  for (const p of partidos) {
    // Supertie de desempate de serie en Regiones (serie de 2 empatada 1–1):
    // NO suma partido (PJ/PG/PP) ni set (SF/SC) ni juegos; SOLO define quién se lleva la serie (+3 pts → 4–1).
    if (p.esTiebreakDesempate) {
      if (p.situacion !== "JUGADO" && p.situacion !== "WO") continue;
      const gId = p.ganadorId;
      if (gId !== p.localId && gId !== p.visitanteId) continue;
      const lId = gId === p.localId ? p.visitanteId : p.localId;
      const g = filas.get(gId);
      const l = filas.get(lId);
      if (!g || !l) continue;

      const claveSerie =
        p.serieId !== undefined
          ? `s:${p.serieId}`
          : p.jornada !== undefined
            ? `j:${p.jornada}:${Math.min(p.localId, p.visitanteId)}-${Math.max(p.localId, p.visitanteId)}`
            : null;
      if (claveSerie) {
        const a = Math.min(gId, lId);
        const b = Math.max(gId, lId);
        const s = series.get(claveSerie) ?? { a, b, winsA: 0, winsB: 0, tiebreakGanador: null };
        s.tiebreakGanador = gId;
        series.set(claveSerie, s);
      }
      continue;
    }

    const r = resolver(p, modoWO);
    if (!r) continue;
    const g = filas.get(r.ganador);
    const l = filas.get(r.perdedor);
    if (!g || !l) continue; // equipo que no es de esta tabla

    const claveSerie =
      p.serieId !== undefined
        ? `s:${p.serieId}`
        : p.jornada !== undefined
          ? `j:${p.jornada}:${Math.min(p.localId, p.visitanteId)}-${Math.max(p.localId, p.visitanteId)}`
          : null;

    g.jugados++; g.ganados++;
    g.setsFavor += r.setsGanador; g.setsContra += r.setsPerdedor;
    g.juegosFavor += r.juegosGanador; g.juegosContra += r.juegosPerdedor;
    l.jugados++; l.perdidos++;
    l.setsFavor += r.setsPerdedor; l.setsContra += r.setsGanador;
    l.juegosFavor += r.juegosPerdedor; l.juegosContra += r.juegosGanador;

    if (claveSerie) {
      g.puntos += PUNTOS_PARTIDO_GANADO;
      const a = Math.min(r.ganador, r.perdedor);
      const b = Math.max(r.ganador, r.perdedor);
      const s = series.get(claveSerie) ?? { a, b, winsA: 0, winsB: 0, tiebreakGanador: null };
      if (r.ganador === a) s.winsA++;
      else s.winsB++;
      series.set(claveSerie, s);
    } else {
      g.puntos += PUNTOS_VICTORIA;
      l.puntos += r.wo ? PUNTOS_WO : PUNTOS_DERROTA;
    }

    sumarMapa(victorias, r.ganador, r.perdedor);
  }

  for (const s of series.values()) {
    const ganadorSerie =
      s.winsA > s.winsB && s.winsA >= 2
        ? s.a
        : s.winsB > s.winsA && s.winsB >= 2
          ? s.b
          : s.winsA === 1 && s.winsB === 1 && s.tiebreakGanador != null
            ? s.tiebreakGanador
            : null;
    if (ganadorSerie === s.a) {
      const g = filas.get(s.a);
      if (g) {
        g.seriesGanadas++;
        g.puntos += PUNTOS_SERIE_GANADA;
      }
      sumarMapa(victoriasSeries, s.a, s.b);
    } else if (ganadorSerie === s.b) {
      const g = filas.get(s.b);
      if (g) {
        g.seriesGanadas++;
        g.puntos += PUNTOS_SERIE_GANADA;
      }
      sumarMapa(victoriasSeries, s.b, s.a);
    }
  }

  const difPartidos = (f: FilaTabla) => f.ganados - f.perdidos;
  const difSets = (f: FilaTabla) => f.setsFavor - f.setsContra;
  const difJuegos = (f: FilaTabla) => f.juegosFavor - f.juegosContra;
  // Los equipos retirados permanecen en `filas` mientras se acumulan resultados (para
  // conservar puntos/sets/games de sus rivales), y se excluyen de la tabla resultante.
  const base = [...filas.values()]
    .filter((f) => !f.retirado)
    .sort(
    (a, b) =>
      b.puntos - a.puntos ||
      b.seriesGanadas - a.seriesGanadas ||
      difPartidos(b) - difPartidos(a) ||
      difSets(b) - difSets(a) ||
      difJuegos(b) - difJuegos(a),
  );

  // Dentro de cada grupo empatado en puntos, series, diferencia de partidos,
  // diferencia de sets y diferencia de juegos:
  // enfrentamiento directo (1.º series ganadas entre empatados, 2.º partidos ganados) y nombre.
  const igual = (a: FilaTabla, b: FilaTabla) =>
    a.puntos === b.puntos &&
    a.seriesGanadas === b.seriesGanadas &&
    difPartidos(a) === difPartidos(b) &&
    difSets(a) === difSets(b) &&
    difJuegos(a) === difJuegos(b);
  const orden: FilaTabla[] = [];
  for (let i = 0; i < base.length; ) {
    let j = i + 1;
    while (j < base.length && igual(base[i], base[j])) j++;
    const grupo = base.slice(i, j);
    const ids = new Set(grupo.map((f) => f.equipoId));
    const directasEn = (mapa: Map<number, Map<number, number>>, f: FilaTabla) =>
      [...(mapa.get(f.equipoId) ?? [])].filter(([rival]) => ids.has(rival)).reduce((s, [, n]) => s + n, 0);
    grupo.sort(
      (a, b) =>
        directasEn(victoriasSeries, b) - directasEn(victoriasSeries, a) ||
        directasEn(victorias, b) - directasEn(victorias, a) ||
        a.equipo.localeCompare(b.equipo, "es"),
    );
    orden.push(...grupo);
    i = j;
  }

  // Explicación oficial del desempate (criterios 2–7, incl. triple empate H2H: series → partidos → alfabético)
  const hayPartidos = orden.some((f) => f.jugados > 0);
  if (hayPartidos) {
    const fmtSigned = (n: number) => (n > 0 ? `+${n}` : `${n}`);
    const titulos: Record<CriterioDesempate, string> = {
      1: "Puntos totales",
      2: "Series ganadas (SG)",
      3: "Diferencia de partidos (PG−PP)",
      4: "Diferencia de sets (SF−SC)",
      5: "Diferencia de juegos (GF−GC)",
      6: "Enfrentamiento directo (H2H)",
      7: "Orden alfabético",
    };

    for (let i = 0; i < orden.length; ) {
      let j = i + 1;
      while (j < orden.length && orden[j].puntos === orden[i].puntos) j++;
      const grupoPts = orden.slice(i, j);
      if (grupoPts.length >= 2) {
        const ids = new Set(grupoPts.map((f) => f.equipoId));
        const esTripleOMas = grupoPts.length >= 3;
        const distinto = (getter: (f: FilaTabla) => number) =>
          new Set(grupoPts.map(getter)).size > 1;
        const directasPts = (mapa: Map<number, Map<number, number>>, f: FilaTabla) =>
          [...(mapa.get(f.equipoId) ?? [])]
            .filter(([rival]) => ids.has(rival))
            .reduce((s, [, n]) => s + n, 0);

        let criterio: CriterioDesempate = 7;
        let detalle = "";

        if (distinto((f) => f.seriesGanadas)) {
          criterio = 2;
          detalle = `SG: ${grupoPts.map((f) => `${f.equipo} (${f.seriesGanadas})`).join(" vs ")}`;
        } else if (distinto(difPartidos)) {
          criterio = 3;
          detalle = `PG−PP: ${grupoPts.map((f) => `${f.equipo} (${fmtSigned(difPartidos(f))})`).join(" vs ")}`;
        } else if (distinto(difSets)) {
          criterio = 4;
          detalle = `SF−SC: ${grupoPts.map((f) => `${f.equipo} (${fmtSigned(difSets(f))})`).join(" vs ")}`;
        } else if (distinto(difJuegos)) {
          criterio = 5;
          detalle = `GF−GC: ${grupoPts.map((f) => `${f.equipo} (${fmtSigned(difJuegos(f))})`).join(" vs ")}`;
        } else if (distinto((f) => directasPts(victoriasSeries, f))) {
          criterio = 6;
          const prefijo = esTripleOMas ? "Mini-tabla H2H (series): " : "H2H (series): ";
          detalle = `${prefijo}${grupoPts
            .map((f) => `${f.equipo} (${directasPts(victoriasSeries, f)})`)
            .join(" vs ")}`;
        } else if (distinto((f) => directasPts(victorias, f))) {
          criterio = 6;
          const prefijo = esTripleOMas ? "Mini-tabla H2H (partidos): " : "H2H (partidos): ";
          detalle = `${prefijo}${grupoPts
            .map((f) => `${f.equipo} (${directasPts(victorias, f)})`)
            .join(" vs ")}`;
        } else {
          criterio = 7;
          detalle = `Igualdad total tras criterios 1–6; ordenado alfabéticamente (${grupoPts
            .map((f) => f.equipo)
            .join(", ")}).`;
        }

        for (const f of grupoPts) {
          f.desempateAplicado = {
            criterio,
            titulo: titulos[criterio],
            detalle,
            rivales: grupoPts.filter((x) => x.equipoId !== f.equipoId).map((x) => x.equipo),
            esTripleOMas,
          };
        }
      } else {
        grupoPts[0].desempateAplicado = null;
      }
      i = j;
    }
  } else {
    for (const f of orden) f.desempateAplicado = null;
  }

  return orden;
}

// ───────────────────────── Cuadro de honor ─────────────────────────
export type PartidoFinal = PartidoTabla & { esFinal: boolean };

/**
 * Campeón y segundo salen de la final; el tercero se carga a mano (posicionFinal = 3).
 * Si la mesa técnica fijó posicionFinal 1 o 2, manda sobre la final.
 */
export function cuadroDeHonor(
  equipos: (EquipoTabla & { posicionFinal: number | null })[],
  partidos: PartidoFinal[],
) {
  const final = partidos.map((p) => ({ p, r: resolver(p) })).find((x) => x.p.esFinal && x.r);
  const manual = (n: number) => equipos.find((e) => e.posicionFinal === n)?.nombre ?? null;
  const nombre = (id: number | undefined) => equipos.find((e) => e.id === id)?.nombre ?? null;
  return {
    campeon: manual(1) ?? nombre(final?.r?.ganador),
    segundo: manual(2) ?? nombre(final?.r?.perdedor),
    tercero: manual(3),
  };
}
