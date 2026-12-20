import type { RondaEliminatoria } from "@/lib/fase2/tipos";
import type {
  CapacidadHorariosResultado,
  ConfigHorariosParada,
  ConflictoCelda,
  CriterioDesempate,
  DesempateExplicado,
  DueloSerie,
  FilaTablaExplicada,
  GrupoBorrador,
  ResumenSerie,
  SerieTorneo,
  SetMarcador,
  SituacionDuelo,
  VistaPreviaCategoria,
} from "./tipos";

// ───────────────────── Constantes oficiales LEP ─────────────────────
// Paridad estricta con src/server/services/standings.ts
export const PUNTOS_PARTIDO_GANADO = 1;
export const PUNTOS_SERIE_GANADA = 3;
export const DURACION_SERIE_DEFAULT_MIN = 210;
export const DURACION_PARTIDO_DEFAULT_MIN = 70;
export const HORA_INICIO_DEFAULT = "10:30";
export const HORA_FIN_DEFAULT = "21:00";

const ETIQUETA_CRITERIO: Record<CriterioDesempate, string> = {
  1: "Puntos",
  2: "Series ganadas (SG)",
  3: "Diferencia de partidos (PG−PP)",
  4: "Diferencia de sets (SF−SC)",
  5: "Diferencia de juegos (GF−GC)",
  6: "Enfrentamiento directo",
  7: "Orden alfabético",
};

// ───────────────────── 1. Grupos y cruces (5A) ─────────────────────

export function letrasGrupo(cantidad: number): string[] {
  const n = Math.max(1, Math.min(26, Math.floor(cantidad)));
  return Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
}

export function repartirEquiposEnGrupos(
  equipoIds: number[],
  numGrupos: number,
): { letra: string; equipoIds: number[] }[] {
  const unicos = [...new Set(equipoIds)];
  const g = Math.max(1, Math.min(Math.max(1, Math.floor(unicos.length / 2)), Math.floor(numGrupos)));
  const letras = letrasGrupo(g);
  const cubetas: number[][] = Array.from({ length: g }, () => []);
  // Reparto equilibrado (serpiente) para evitar desbalances entre grupos.
  unicos.forEach((id, idx) => {
    const fila = Math.floor(idx / g);
    const col = idx % g;
    const target = fila % 2 === 0 ? col : g - 1 - col;
    cubetas[target].push(id);
  });
  return letras.map((letra, i) => ({ letra, equipoIds: cubetas[i] }));
}

export function jornadasRoundRobinExacto(numEquipos: number): number {
  if (numEquipos < 2) return 0;
  return numEquipos % 2 === 0 ? numEquipos - 1 : numEquipos;
}

export interface CruceConJornada {
  jornada: number;
  localId: number;
  visitanteId: number;
}

export interface DescansoPorJornada {
  jornada: number;
  equipoId: number;
}

/**
 * Método del círculo determinista para un subgrupo.
 * Si J > ronda completa, rellena evitando repetir rivales en jornadas consecutivas.
 */
export function generarCrucesSubgrupo(
  equipoIds: number[],
  jornadas: number,
): { cruces: CruceConJornada[]; descansos: DescansoPorJornada[] } {
  const baseIds = [...new Set(equipoIds)].sort((a, b) => a - b);
  if (baseIds.length < 2 || jornadas <= 0) return { cruces: [], descansos: [] };

  const lista: (number | null)[] = [...baseIds];
  if (lista.length % 2 === 1) lista.push(null);

  const n = lista.length;
  const rondasRR = n - 1;
  const porRonda: { cruces: CruceConJornada[]; descanso: number | null }[] = [];

  let rueda = [...lista];
  for (let r = 0; r < rondasRR; r++) {
    const crucesRonda: CruceConJornada[] = [];
    let descanso: number | null = null;
    for (let i = 0; i < n / 2; i++) {
      const a = rueda[i];
      const b = rueda[n - 1 - i];
      if (a === null && b !== null) {
        descanso = b;
      } else if (b === null && a !== null) {
        descanso = a;
      } else if (a !== null && b !== null) {
        const [localId, visitanteId] = (r + i) % 2 === 0 ? [a, b] : [b, a];
        crucesRonda.push({ jornada: r + 1, localId, visitanteId });
      }
    }
    porRonda.push({ cruces: crucesRonda, descanso });
    rueda = [rueda[0], rueda[n - 1], ...rueda.slice(1, n - 1)];
  }

  const cruces: CruceConJornada[] = [];
  const descansos: DescansoPorJornada[] = [];

  for (let j = 1; j <= jornadas; j++) {
    const idx = (j - 1) % rondasRR;
    const vuelta = Math.floor((j - 1) / rondasRR);
    const origen = porRonda[idx];
    for (const c of origen.cruces) {
      cruces.push({
        jornada: j,
        localId: vuelta % 2 === 0 ? c.localId : c.visitanteId,
        visitanteId: vuelta % 2 === 0 ? c.visitanteId : c.localId,
      });
    }
    if (origen.descanso !== null) {
      descansos.push({ jornada: j, equipoId: origen.descanso });
    }
  }

  return { cruces, descansos };
}

export function calcularVistaPreviaGrupos(
  equiposAprobados: number,
  numGrupos: number,
  jornadas: number,
): VistaPreviaCategoria {
  if (equiposAprobados < 2) {
    return {
      reparto: [],
      repartoTexto: "—",
      seriesTotal: 0,
      partidosTotal: 0,
      hayImpar: false,
      alertaJornadas: "MENOR",
      avisos: ["Menos de 2 equipos (omitida automáticamente)"],
    };
  }

  const maxGrupos = Math.max(1, Math.floor(equiposAprobados / 2));
  const g = Math.max(1, Math.min(maxGrupos, Math.floor(numGrupos)));
  const j = Math.max(1, Math.floor(jornadas));
  const ids = Array.from({ length: equiposAprobados }, (_, i) => i + 1);
  const grupos = repartirEquiposEnGrupos(ids, g);

  const reparto = grupos.map((gr) => gr.equipoIds.length);
  const repartoTexto = grupos.map((gr) => `${gr.letra}:${gr.equipoIds.length}`).join(" · ");
  const hayImpar = reparto.some((tam) => tam % 2 === 1);

  let seriesTotal = 0;
  for (const gr of grupos) {
    seriesTotal += generarCrucesSubgrupo(gr.equipoIds, j).cruces.length;
  }
  const partidosTotal = seriesTotal * 3;

  // Referencia contra tamaño mayor de subgrupo (ej. 4 equipos → J = 3 exacto)
  const tamMax = Math.max(...reparto);
  const exacto = jornadasRoundRobinExacto(tamMax);
  const alertaJornadas: "EXACTA" | "MENOR" | "MAYOR" =
    j === exacto ? "EXACTA" : j < exacto ? "MENOR" : "MAYOR";

  const avisos: string[] = [];
  if (hayImpar) avisos.push("Impar: habrá descansos");
  if (alertaJornadas === "EXACTA") {
    avisos.push("Todos contra todos exacto (J = N − 1)");
  } else if (alertaJornadas === "MENOR") {
    avisos.push(`J < ${exacto} (menos rondas que todos contra todos)`);
  } else {
    avisos.push(`J > ${exacto} (rivales repetidos)`);
  }

  return {
    reparto,
    repartoTexto,
    seriesTotal,
    partidosTotal,
    hayImpar,
    alertaJornadas,
    avisos,
  };
}

export function validarIntercambioCruceMismaJornada(
  series: SerieTorneo[],
  serieAId: string,
  ladoA: "LOCAL" | "VISITANTE",
  serieBId: string,
  ladoB: "LOCAL" | "VISITANTE",
): { ok: true; series: SerieTorneo[] } | { ok: false; error: string } {
  const a = series.find((s) => s.id === serieAId);
  const b = series.find((s) => s.id === serieBId);
  if (!a || !b) return { ok: false, error: "No se encontraron las series seleccionadas." };
  if (a.id === b.id) return { ok: false, error: "Elige dos series distintas para intercambiar." };
  if (a.jornada !== b.jornada) {
    return { ok: false, error: "Solo puedes intercambiar equipos entre series de la misma jornada." };
  }
  const eqA = ladoA === "LOCAL" ? a.local : a.visitante;
  const eqB = ladoB === "LOCAL" ? b.local : b.visitante;
  if (!eqA || !eqB) {
    return { ok: false, error: "Ambas posiciones deben tener un equipo asignado." };
  }
  if (eqA.id === eqB.id) {
    return { ok: false, error: "Es el mismo equipo en ambas posiciones." };
  }

  const otroA = ladoA === "LOCAL" ? a.visitante : a.local;
  const otroB = ladoB === "LOCAL" ? b.visitante : b.local;
  if (otroA?.id === eqB.id || otroB?.id === eqA.id) {
    return { ok: false, error: "El intercambio provocaría un enfrentamiento de un equipo consigo mismo." };
  }

  const actualizadas = series.map((s) => {
    if (s.id === a.id) {
      return ladoA === "LOCAL" ? { ...s, local: eqB } : { ...s, visitante: eqB };
    }
    if (s.id === b.id) {
      return ladoB === "LOCAL" ? { ...s, local: eqA } : { ...s, visitante: eqA };
    }
    return s;
  });

  // Anti-duplicado dentro de la jornada
  const vistos = new Set<number>();
  for (const s of actualizadas.filter((x) => x.jornada === a.jornada)) {
    for (const eq of [s.local, s.visitante]) {
      if (!eq) continue;
      if (vistos.has(eq.id)) {
        return { ok: false, error: `${eq.nombre} quedaría duplicado en la Jornada ${a.jornada}.` };
      }
      vistos.add(eq.id);
    }
  }

  return { ok: true, series: actualizadas };
}

export function gruposTienenErrorParaPublicar(grupos: GrupoBorrador[]): string | null {
  for (const gr of grupos) {
    if (gr.equipoIds.length < 2) {
      return `Grupo ${gr.letra} tiene menos de 2 equipos.`;
    }
    if (gr.desactualizado) {
      return `Grupo ${gr.letra} tiene cruces desactualizados. Recalcula antes de publicar.`;
    }
  }
  return null;
}

// ───────────────────── 2. Horarios y capacidad (5B) ─────────────────────

export function horaAMinutos(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function minutosAHora(min: number): string {
  const clamped = Math.max(0, Math.round(min));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function sumarMinutosHora(hhmm: string, minutos: number): string {
  return minutosAHora(horaAMinutos(hhmm) + minutos);
}

export function generarBloquesDelDia(
  horaInicio: string,
  horaFin: string,
  duracionSerieMin: number,
): { orden: number; horaInicio: string; horaFin: string }[] {
  const ini = horaAMinutos(horaInicio);
  const fin = horaAMinutos(horaFin);
  const dur = Math.max(30, Math.floor(duracionSerieMin));
  if (fin <= ini || fin - ini < dur) return [];

  const bloques: { orden: number; horaInicio: string; horaFin: string }[] = [];
  let cursor = ini;
  let orden = 1;
  while (cursor + dur <= fin && orden <= 12) {
    bloques.push({
      orden,
      horaInicio: minutosAHora(cursor),
      horaFin: minutosAHora(cursor + dur),
    });
    cursor += dur;
    orden++;
  }
  return bloques;
}

export function calcularCapacidadHorarios(
  config: ConfigHorariosParada,
  seriesAUbicar: number,
): CapacidadHorariosResultado {
  const bloquesDetalle = generarBloquesDelDia(
    config.horaInicio,
    config.horaFin,
    config.duracionSerieMin,
  );
  const bloquesPorDia = bloquesDetalle.length;
  const numCanchas = Math.max(1, Math.floor(config.numCanchas));
  const seriesPorDia = bloquesPorDia * numCanchas;
  const partidosPorDia = seriesPorDia * 3;
  const dias = Math.max(1, config.fechasPorJornada.length);
  const capacidadTotal = seriesPorDia * dias;
  const diff = capacidadTotal - seriesAUbicar;

  return {
    bloquesPorDia,
    bloquesDetalle,
    seriesPorDia,
    partidosPorDia,
    seriesAUbicar,
    capacidadTotal,
    holgura: Math.max(0, diff),
    faltan: Math.max(0, -diff),
    suficiente: diff >= 0,
  };
}

export function detectarConflictosEnGrilla(
  series: SerieTorneo[],
): Map<string, ConflictoCelda[]> {
  const mapa = new Map<string, ConflictoCelda[]>();
  const agregar = (id: string, c: ConflictoCelda) => {
    const lista = mapa.get(id) ?? [];
    lista.push(c);
    mapa.set(id, lista);
  };

  const ubicadas = series.filter(
    (s) => s.esVigente && s.bloqueHorarioId !== null && s.cancha !== null,
  );

  for (let i = 0; i < ubicadas.length; i++) {
    for (let j = i + 1; j < ubicadas.length; j++) {
      const a = ubicadas[i];
      const b = ubicadas[j];
      if (a.bloqueHorarioId !== b.bloqueHorarioId) continue;

      const labelA = `${a.local?.nombre ?? "Por definir"} vs ${a.visitante?.nombre ?? "Por definir"}`;
      const labelB = `${b.local?.nombre ?? "Por definir"} vs ${b.visitante?.nombre ?? "Por definir"}`;

      const canchaA = (a.cancha ?? "").trim().toLowerCase();
      const canchaB = (b.cancha ?? "").trim().toLowerCase();

      if (canchaA && canchaA === canchaB) {
        agregar(a.id, {
          tipo: "CANCHA_OCUPADA",
          serieId: a.id,
          otraSerieId: b.id,
          otraSerieLabel: labelB,
          detalle: `Choque en ${a.cancha} (${a.horaInicio ?? "bloque"}) con ${labelB}`,
        });
        agregar(b.id, {
          tipo: "CANCHA_OCUPADA",
          serieId: b.id,
          otraSerieId: a.id,
          otraSerieLabel: labelA,
          detalle: `Choque en ${b.cancha} (${b.horaInicio ?? "bloque"}) con ${labelA}`,
        });
      }

      const eqA = new Set([a.local?.id, a.visitante?.id].filter((x): x is number => x !== undefined));
      const eqB = [b.local?.id, b.visitante?.id].filter((x): x is number => x !== undefined);
      const compartido = eqB.find((id) => eqA.has(id));
      if (compartido !== undefined) {
        const nom =
          a.local?.id === compartido
            ? a.local.nombre
            : a.visitante?.id === compartido
              ? a.visitante.nombre
              : "Equipo";
        agregar(a.id, {
          tipo: "EQUIPO_OCUPADO",
          serieId: a.id,
          otraSerieId: b.id,
          otraSerieLabel: labelB,
          detalle: `${nom} ya juega en este mismo bloque contra ${labelB}`,
        });
        agregar(b.id, {
          tipo: "EQUIPO_OCUPADO",
          serieId: b.id,
          otraSerieId: a.id,
          otraSerieLabel: labelA,
          detalle: `${nom} ya juega en este mismo bloque contra ${labelA}`,
        });
      }
    }
  }

  return mapa;
}

// ───────────────────── 3. Marcador, duelos y alineación ─────────────────────

function ganaSetPadel(a: number, b: number): boolean {
  return (a === 6 && b <= 4) || (a === 7 && (b === 5 || b === 6));
}

function ganaSuperTiebreakPadel(a: number, b: number): boolean {
  return a >= 10 && a - b >= 2 && (a === 10 || a - b === 2);
}

export function contarSetsPorLado(sets: SetMarcador[]): {
  setsLocal: number;
  setsVisitante: number;
} {
  let setsLocal = 0;
  let setsVisitante = 0;
  for (const s of sets) {
    if (s.local > s.visitante) setsLocal++;
    else if (s.visitante > s.local) setsVisitante++;
  }
  return { setsLocal, setsVisitante };
}

export function necesitaSuperTiebreak(set1: SetMarcador | null, set2: SetMarcador | null): boolean {
  if (!set1 || !set2) return false;
  const g1 = set1.local > set1.visitante ? "L" : set1.visitante > set1.local ? "V" : null;
  const g2 = set2.local > set2.visitante ? "L" : set2.visitante > set2.local ? "V" : null;
  return g1 !== null && g2 !== null && g1 !== g2;
}

/**
 * Validación de marcador LEP en cliente (paridad con src/server/services/marcador.ts).
 * W.O. registra 2-0 en sets únicamente (0 juegos al diferencial).
 */
export function validarMarcadorUI(params: {
  sets: SetMarcador[];
  esWO: boolean;
  ganadorWOId: number | null;
  localId: number;
  visitanteId: number;
}):
  | {
      ok: true;
      situacion: "JUGADO" | "WO";
      ganadorId: number;
      setsLocal: number;
      setsVisitante: number;
    }
  | { ok: false; error: string } {
  if (params.esWO) {
    if (
      params.ganadorWOId !== params.localId &&
      params.ganadorWOId !== params.visitanteId
    ) {
      return { ok: false, error: "Selecciona el equipo ganador del W.O." };
    }
    const localGana = params.ganadorWOId === params.localId;
    return {
      ok: true,
      situacion: "WO",
      ganadorId: params.ganadorWOId,
      setsLocal: localGana ? 2 : 0,
      setsVisitante: localGana ? 0 : 2,
    };
  }

  const { sets } = params;
  if (sets.length < 2) {
    return { ok: false, error: "Completa los dos primeros sets." };
  }
  if (sets.length > 3) {
    return { ok: false, error: "Máximo dos sets y un super tie-break." };
  }

  let setsLocal = 0;
  let setsVisitante = 0;
  for (let i = 0; i < 2; i++) {
    const s = sets[i];
    if (
      !Number.isInteger(s.local) ||
      !Number.isInteger(s.visitante) ||
      s.local < 0 ||
      s.visitante < 0
    ) {
      return { ok: false, error: `El set ${i + 1} tiene un valor inválido.` };
    }
    const [mayor, menor] = s.local > s.visitante ? [s.local, s.visitante] : [s.visitante, s.local];
    if (!ganaSetPadel(mayor, menor)) {
      return {
        ok: false,
        error: `Set ${i + 1} inválido: se gana a 6 con 2 de ventaja, 7-5 o 7-6.`,
      };
    }
    if (s.local > s.visitante) setsLocal++;
    else setsVisitante++;
  }

  if (setsLocal !== setsVisitante) {
    if (sets.length === 3) {
      return { ok: false, error: "Con 2-0 en sets no corresponde super tie-break." };
    }
    return {
      ok: true,
      situacion: "JUGADO",
      ganadorId: setsLocal > setsVisitante ? params.localId : params.visitanteId,
      setsLocal,
      setsVisitante,
    };
  }

  const stb = sets[2];
  if (!stb) {
    return { ok: false, error: "Con sets 1-1 debes ingresar el super tie-break a 10." };
  }
  const [mayor, menor] = stb.local > stb.visitante ? [stb.local, stb.visitante] : [stb.visitante, stb.local];
  if (!ganaSuperTiebreakPadel(mayor, menor)) {
    return { ok: false, error: "El super tie-break se gana a 10 con 2 de ventaja." };
  }
  const localGana = stb.local > stb.visitante;
  return {
    ok: true,
    situacion: "JUGADO",
    ganadorId: localGana ? params.localId : params.visitanteId,
    setsLocal: setsLocal + (localGana ? 1 : 0),
    setsVisitante: setsVisitante + (localGana ? 0 : 1),
  };
}

export function formatearMarcadorSets(duelo: Pick<DueloSerie, "situacion" | "sets">): string {
  if (duelo.situacion === "WO") return "W.O. (2–0)";
  if (duelo.situacion === "ANULADO") return "Anulado";
  if (duelo.sets.length === 0) return "Pendiente";
  return duelo.sets.map((s) => `${s.local}-${s.visitante}`).join(" ");
}

export function resumirSerie(serie: SerieTorneo): ResumenSerie {
  const localId = serie.local?.id ?? null;
  const visitanteId = serie.visitante?.id ?? null;
  const duelosTotal = serie.duelos.length || 3;

  let duelosJugados = 0;
  let victoriasLocal = 0;
  let victoriasVisitante = 0;

  for (const d of serie.duelos) {
    if (d.situacion !== "JUGADO" && d.situacion !== "WO") continue;
    duelosJugados++;
    if (d.ganadorId !== null && d.ganadorId === localId) victoriasLocal++;
    else if (d.ganadorId !== null && d.ganadorId === visitanteId) victoriasVisitante++;
  }

  let puntosLocal = victoriasLocal * PUNTOS_PARTIDO_GANADO;
  let puntosVisitante = victoriasVisitante * PUNTOS_PARTIDO_GANADO;

  let ganadorSerieId: number | null = null;
  if (victoriasLocal >= 2 && victoriasLocal > victoriasVisitante && localId !== null) {
    ganadorSerieId = localId;
    puntosLocal += PUNTOS_SERIE_GANADA;
  } else if (
    victoriasVisitante >= 2 &&
    victoriasVisitante > victoriasLocal &&
    visitanteId !== null
  ) {
    ganadorSerieId = visitanteId;
    puntosVisitante += PUNTOS_SERIE_GANADA;
  }

  const estadoSerie =
    duelosJugados === 0
      ? "PENDIENTE"
      : serie.fase === "ELIMINATORIA" && ganadorSerieId !== null
        ? "COMPLETADA"
        : duelosJugados >= duelosTotal
          ? "COMPLETADA"
          : "EN_CURSO";

  const marcadorTexto =
    duelosJugados === 0
      ? "0–0"
      : serie.fase === "GRUPOS" && ganadorSerieId !== null
        ? `${puntosLocal}–${puntosVisitante}`
        : `${victoriasLocal}–${victoriasVisitante}`;

  return {
    duelosJugados,
    duelosTotal,
    victoriasLocal,
    victoriasVisitante,
    puntosLocal,
    puntosVisitante,
    estadoSerie,
    ganadorSerieId,
    marcadorTexto,
  };
}

/**
 * Regla dura: un mismo jugador NO puede jugar 2 partidos de la misma serie.
 * Devuelve un mapa `jugadorId -> ordenDuelo (1|2|3)` de los otros duelos.
 */
export function obtenerJugadoresUsadosEnOtrosDuelos(
  serie: Pick<SerieTorneo, "duelos">,
  dueloActualOrden: number,
): Map<number, number> {
  const mapa = new Map<number, number>();
  for (const d of serie.duelos) {
    if (d.orden === dueloActualOrden) continue;
    for (const jId of [...d.jugadoresLocalIds, ...d.jugadoresVisitanteIds]) {
      mapa.set(jId, d.orden);
    }
  }
  return mapa;
}

// ───────────────────── 4. Tabla de posiciones y desempate 1–7 (5C) ─────────────────────

export interface EquipoParaTabla {
  id: number;
  nombre: string;
  grupo?: string | null;
  retirado?: boolean;
}

export interface PartidoParaTabla {
  localId: number;
  visitanteId: number;
  jornada?: number;
  serieId?: string | number;
  situacion: SituacionDuelo;
  ganadorId: number | null;
  sets: SetMarcador[];
}

export function obtenerCorteClasificacion(numGrupos: number): number {
  return numGrupos <= 1 ? 4 : 2;
}

function resolverPartidoTabla(p: PartidoParaTabla): {
  ganador: number;
  perdedor: number;
  setsGanador: number;
  setsPerdedor: number;
  juegosGanador: number;
  juegosPerdedor: number;
} | null {
  // W.O. oficial LEP (SETS_2_0): 2-0 en sets únicamente, 0 juegos al diferencial.
  if (p.situacion === "WO") {
    if (p.ganadorId === null) return null;
    const perdedor = p.ganadorId === p.localId ? p.visitanteId : p.localId;
    return {
      ganador: p.ganadorId,
      perdedor,
      setsGanador: 2,
      setsPerdedor: 0,
      juegosGanador: 0,
      juegosPerdedor: 0,
    };
  }
  if (p.situacion !== "JUGADO") return null;

  const { setsLocal, setsVisitante } = contarSetsPorLado(p.sets);
  const juegosLocal = p.sets.reduce((acc, s) => acc + s.local, 0);
  const juegosVisitante = p.sets.reduce((acc, s) => acc + s.visitante, 0);
  const ganador =
    p.ganadorId ??
    (setsLocal > setsVisitante ? p.localId : setsVisitante > setsLocal ? p.visitanteId : null);
  if (ganador === null) return null;

  const ganaLocal = ganador === p.localId;
  return {
    ganador,
    perdedor: ganaLocal ? p.visitanteId : p.localId,
    setsGanador: ganaLocal ? setsLocal : setsVisitante,
    setsPerdedor: ganaLocal ? setsVisitante : setsLocal,
    juegosGanador: ganaLocal ? juegosLocal : juegosVisitante,
    juegosPerdedor: ganaLocal ? juegosVisitante : juegosLocal,
  };
}

/**
 * Calcula la tabla oficial LEP con paridad exacta respecto a `src/server/services/standings.ts`
 * y explica el criterio exacto de desempate (1–7) para equipos empatados en puntos.
 *
 * TODO(back): mover el cálculo de `desempateAplicado` a `src/server/services/standings.ts`
 * para que sea única fuente de verdad entre cliente y servidor.
 */
export function calcularTablaExplicada(
  equipos: EquipoParaTabla[],
  partidos: PartidoParaTabla[],
): FilaTablaExplicada[] {
  const filas = new Map<number, FilaTablaExplicada>(
    equipos.map((e) => [
      e.id,
      {
        equipoId: e.id,
        equipo: e.nombre,
        grupo: e.grupo ?? null,
        retirado: e.retirado ?? false,
        pj: 0,
        pg: 0,
        pp: 0,
        difPartidos: 0,
        sg: 0,
        sf: 0,
        sc: 0,
        difSets: 0,
        gf: 0,
        gc: 0,
        difJuegos: 0,
        puntos: 0,
        posicion: 0,
        desempateAplicado: null,
      },
    ]),
  );

  const victoriasPartidos = new Map<number, Map<number, number>>();
  const victoriasSeries = new Map<number, Map<number, number>>();
  const seriesMap = new Map<string, { a: number; b: number; winsA: number; winsB: number }>();

  const sumarMapa = (mapa: Map<number, Map<number, number>>, g: number, p: number) => {
    const inner = mapa.get(g) ?? new Map<number, number>();
    inner.set(p, (inner.get(p) ?? 0) + 1);
    mapa.set(g, inner);
  };

  for (const p of partidos) {
    const r = resolverPartidoTabla(p);
    if (!r) continue;
    const g = filas.get(r.ganador);
    const l = filas.get(r.perdedor);
    if (!g || !l) continue;

    g.pj++;
    g.pg++;
    g.sf += r.setsGanador;
    g.sc += r.setsPerdedor;
    g.gf += r.juegosGanador;
    g.gc += r.juegosPerdedor;

    l.pj++;
    l.pp++;
    l.sf += r.setsPerdedor;
    l.sc += r.setsGanador;
    l.gf += r.juegosPerdedor;
    l.gc += r.juegosGanador;

    const claveSerie =
      p.serieId !== undefined
        ? `s:${p.serieId}`
        : p.jornada !== undefined
          ? `j:${p.jornada}:${Math.min(p.localId, p.visitanteId)}-${Math.max(p.localId, p.visitanteId)}`
          : `m:${Math.min(p.localId, p.visitanteId)}-${Math.max(p.localId, p.visitanteId)}`;

    g.puntos += PUNTOS_PARTIDO_GANADO;
    const a = Math.min(r.ganador, r.perdedor);
    const b = Math.max(r.ganador, r.perdedor);
    const s = seriesMap.get(claveSerie) ?? { a, b, winsA: 0, winsB: 0 };
    if (r.ganador === a) s.winsA++;
    else s.winsB++;
    seriesMap.set(claveSerie, s);

    sumarMapa(victoriasPartidos, r.ganador, r.perdedor);
  }

  for (const s of seriesMap.values()) {
    if (s.winsA >= 2 && s.winsA > s.winsB) {
      const g = filas.get(s.a);
      if (g) {
        g.sg++;
        g.puntos += PUNTOS_SERIE_GANADA;
      }
      sumarMapa(victoriasSeries, s.a, s.b);
    } else if (s.winsB >= 2 && s.winsB > s.winsA) {
      const g = filas.get(s.b);
      if (g) {
        g.sg++;
        g.puntos += PUNTOS_SERIE_GANADA;
      }
      sumarMapa(victoriasSeries, s.b, s.a);
    }
  }

  for (const f of filas.values()) {
    f.difPartidos = f.pg - f.pp;
    f.difSets = f.sf - f.sc;
    f.difJuegos = f.gf - f.gc;
  }

  const base = [...filas.values()].sort(
    (a, b) =>
      b.puntos - a.puntos ||
      b.sg - a.sg ||
      b.difPartidos - a.difPartidos ||
      b.difSets - a.difSets ||
      b.difJuegos - a.difJuegos,
  );

  const directasEn = (mapa: Map<number, Map<number, number>>, ids: Set<number>, equipoId: number) =>
    [...(mapa.get(equipoId) ?? [])]
      .filter(([rival]) => ids.has(rival))
      .reduce((acc, [, n]) => acc + n, 0);

  // Resolver empates en criterios 1–5 con enfrentamiento directo (series → partidos) y alfabético
  const orden: FilaTablaExplicada[] = [];
  for (let i = 0; i < base.length; ) {
    let j = i + 1;
    while (
      j < base.length &&
      base[i].puntos === base[j].puntos &&
      base[i].sg === base[j].sg &&
      base[i].difPartidos === base[j].difPartidos &&
      base[i].difSets === base[j].difSets &&
      base[i].difJuegos === base[j].difJuegos
    ) {
      j++;
    }
    const subgrupo = base.slice(i, j);
    const ids = new Set(subgrupo.map((f) => f.equipoId));
    subgrupo.sort(
      (a, b) =>
        directasEn(victoriasSeries, ids, b.equipoId) -
          directasEn(victoriasSeries, ids, a.equipoId) ||
        directasEn(victoriasPartidos, ids, b.equipoId) -
          directasEn(victoriasPartidos, ids, a.equipoId) ||
        a.equipo.localeCompare(b.equipo, "es"),
    );
    orden.push(...subgrupo);
    i = j;
  }

  // Explicación de desempate únicamente para equipos empatados en Pts (si todos tienen > 0 o hay al menos un partido)
  const hayPartidos = orden.some((f) => f.pj > 0);
  const fmtSigned = (n: number) => (n > 0 ? `+${n}` : `${n}`);

  const explicarGrupoPuntos = (grupo: FilaTablaExplicada[]) => {
    if (grupo.length < 2 || !hayPartidos) return;
    const ids = new Set(grupo.map((f) => f.equipoId));
    const esTripleOMas = grupo.length >= 3;

    const distinto = (getter: (f: FilaTablaExplicada) => number) =>
      new Set(grupo.map(getter)).size > 1;

    let criterio: CriterioDesempate = 7;
    let detalle = "";

    if (distinto((f) => f.sg)) {
      criterio = 2;
      detalle = `SG: ${grupo.map((f) => `${f.equipo} (${f.sg})`).join(" vs ")}`;
    } else if (distinto((f) => f.difPartidos)) {
      criterio = 3;
      detalle = `PG−PP: ${grupo.map((f) => `${f.equipo} (${fmtSigned(f.difPartidos)})`).join(" vs ")}`;
    } else if (distinto((f) => f.difSets)) {
      criterio = 4;
      detalle = `SF−SC: ${grupo.map((f) => `${f.equipo} (${fmtSigned(f.difSets)})`).join(" vs ")}`;
    } else if (distinto((f) => f.difJuegos)) {
      criterio = 5;
      detalle = `GF−GC: ${grupo.map((f) => `${f.equipo} (${fmtSigned(f.difJuegos)})`).join(" vs ")}`;
    } else if (distinto((f) => directasEn(victoriasSeries, ids, f.equipoId))) {
      criterio = 6;
      const prefijo = esTripleOMas ? "Mini-tabla H2H (series): " : "H2H (series): ";
      detalle = `${prefijo}${grupo
        .map((f) => `${f.equipo} (${directasEn(victoriasSeries, ids, f.equipoId)})`)
        .join(" vs ")}`;
    } else if (distinto((f) => directasEn(victoriasPartidos, ids, f.equipoId))) {
      criterio = 6;
      const prefijo = esTripleOMas ? "Mini-tabla H2H (partidos): " : "H2H (partidos): ";
      detalle = `${prefijo}${grupo
        .map((f) => `${f.equipo} (${directasEn(victoriasPartidos, ids, f.equipoId)})`)
        .join(" vs ")}`;
    } else {
      criterio = 7;
      detalle = `Igualdad total tras criterios 1–6; ordenado alfabéticamente (${grupo
        .map((f) => f.equipo)
        .join(", ")}).`;
    }

    for (const f of grupo) {
      const rivales = grupo.filter((x) => x.equipoId !== f.equipoId).map((x) => x.equipo);
      const ex: DesempateExplicado = {
        criterio,
        titulo: `Criterio ${criterio} · ${ETIQUETA_CRITERIO[criterio]}`,
        detalle,
        rivales,
        esTripleOMas,
      };
      f.desempateAplicado = ex;
    }
  };

  for (let i = 0; i < orden.length; ) {
    let j = i + 1;
    while (j < orden.length && orden[i].puntos === orden[j].puntos) j++;
    explicarGrupoPuntos(orden.slice(i, j));
    i = j;
  }

  orden.forEach((f, idx) => {
    f.posicion = idx + 1;
  });

  return orden;
}

export function extraerPartidosDeSeries(series: SerieTorneo[]): PartidoParaTabla[] {
  const out: PartidoParaTabla[] = [];
  for (const s of series) {
    if (s.fase !== "GRUPOS" || !s.esVigente || !s.local || !s.visitante) continue;
    for (const d of s.duelos) {
      out.push({
        localId: s.local.id,
        visitanteId: s.visitante.id,
        jornada: s.jornada,
        serieId: s.id,
        situacion: d.situacion,
        ganadorId: d.ganadorId,
        sets: d.sets,
      });
    }
  }
  return out;
}

// ───────────────────── 5. Eliminatorias y cascada (5D) ─────────────────────

/**
 * Devuelve la mayor ronda eliminatoria elegible para `numEquipos`.
 * Evita preseleccionar una ronda deshabilitada en 5D Estado A.
 */
export function mayorRondaElegible(numEquipos: number): RondaEliminatoria {
  if (numEquipos >= 8) return "CUARTOS";
  if (numEquipos >= 4) return "SEMIFINAL";
  return "FINAL";
}

/**
 * Devuelve únicamente los equipos que participan en `series` (manteniendo consistencia
 * exacta entre 5C Tablas y 5D Eliminatorias cuando existen series oficiales).
 */
export function equiposParticipantesDeSeries(
  series: SerieTorneo[],
  todosEquipos: { id: number; nombre: string }[],
): { id: number; nombre: string }[] {
  if (series.length === 0) return todosEquipos;
  const nombrePorId = new Map(todosEquipos.map((e) => [e.id, e.nombre]));
  const ids = new Set<number>();
  for (const s of series) {
    if (s.local && !s.local.placeholder) ids.add(s.local.id);
    if (s.visitante && !s.visitante.placeholder) ids.add(s.visitante.id);
  }
  if (ids.size === 0) return todosEquipos;
  return [...ids].map((id) => ({
    id,
    nombre: nombrePorId.get(id) ?? `Equipo ${id}`,
  }));
}

export interface CruceEliminatoriaSugerido {
  etiqueta: string; // QF1, SF1, FINAL
  local: { id: number; nombre: string; seedLabel: string };
  visitante: { id: number; nombre: string; seedLabel: string };
}

export function sugerirCrucesEliminatoria(params: {
  ronda: RondaEliminatoria;
  tablasPorGrupo: Record<string, FilaTablaExplicada[]>;
  rankingGeneral: FilaTablaExplicada[];
}): { ok: true; cruces: CruceEliminatoriaSugerido[]; esCruzado: boolean } | { ok: false; error: string } {
  const { ronda, tablasPorGrupo, rankingGeneral } = params;
  const requeridos = ronda === "CUARTOS" ? 8 : ronda === "SEMIFINAL" ? 4 : 2;
  const nombresGrupos = Object.keys(tablasPorGrupo).sort();

  const wrap = (f: FilaTablaExplicada, seedLabel: string) => ({
    id: f.equipoId,
    nombre: f.equipo,
    seedLabel,
  });

  // Cruce cruzado A/B cuando existen 2 grupos con suficientes clasificados
  if (nombresGrupos.length >= 2) {
    const gA = tablasPorGrupo[nombresGrupos[0]] ?? [];
    const gB = tablasPorGrupo[nombresGrupos[1]] ?? [];

    if (ronda === "FINAL" && gA.length >= 1 && gB.length >= 1) {
      return {
        ok: true,
        esCruzado: true,
        cruces: [
          {
            etiqueta: "FINAL",
            local: wrap(gA[0], `1.º ${nombresGrupos[0]}`),
            visitante: wrap(gB[0], `1.º ${nombresGrupos[1]}`),
          },
        ],
      };
    }

    if (ronda === "SEMIFINAL" && gA.length >= 2 && gB.length >= 2) {
      return {
        ok: true,
        esCruzado: true,
        cruces: [
          {
            etiqueta: "SF1",
            local: wrap(gA[0], `1.º ${nombresGrupos[0]}`),
            visitante: wrap(gB[1], `2.º ${nombresGrupos[1]}`),
          },
          {
            etiqueta: "SF2",
            local: wrap(gB[0], `1.º ${nombresGrupos[1]}`),
            visitante: wrap(gA[1], `2.º ${nombresGrupos[0]}`),
          },
        ],
      };
    }

    if (ronda === "CUARTOS" && nombresGrupos.length === 2 && gA.length >= 4 && gB.length >= 4) {
      return {
        ok: true,
        esCruzado: true,
        cruces: [
          {
            etiqueta: "QF1",
            local: wrap(gA[0], `1.º ${nombresGrupos[0]}`),
            visitante: wrap(gB[3], `4.º ${nombresGrupos[1]}`),
          },
          {
            etiqueta: "QF2",
            local: wrap(gB[1], `2.º ${nombresGrupos[1]}`),
            visitante: wrap(gA[2], `3.º ${nombresGrupos[0]}`),
          },
          {
            etiqueta: "QF3",
            local: wrap(gB[0], `1.º ${nombresGrupos[1]}`),
            visitante: wrap(gA[3], `4.º ${nombresGrupos[0]}`),
          },
          {
            etiqueta: "QF4",
            local: wrap(gA[1], `2.º ${nombresGrupos[0]}`),
            visitante: wrap(gB[2], `3.º ${nombresGrupos[1]}`),
          },
        ],
      };
    }
  }

  // Ranking general (1 solo grupo o fallback para 3+ grupos)
  if (rankingGeneral.length < requeridos) {
    return {
      ok: false,
      error: `Para abrir ${ronda} se necesitan al menos ${requeridos} equipos (disponibles: ${rankingGeneral.length}).`,
    };
  }

  const r = rankingGeneral.slice(0, requeridos);
  if (ronda === "FINAL") {
    return {
      ok: true,
      esCruzado: false,
      cruces: [{ etiqueta: "FINAL", local: wrap(r[0], "1.º"), visitante: wrap(r[1], "2.º") }],
    };
  }
  if (ronda === "SEMIFINAL") {
    return {
      ok: true,
      esCruzado: false,
      cruces: [
        { etiqueta: "SF1", local: wrap(r[0], "1.º"), visitante: wrap(r[3], "4.º") },
        { etiqueta: "SF2", local: wrap(r[1], "2.º"), visitante: wrap(r[2], "3.º") },
      ],
    };
  }
  return {
    ok: true,
    esCruzado: false,
    cruces: [
      { etiqueta: "QF1", local: wrap(r[0], "1.º"), visitante: wrap(r[7], "8.º") },
      { etiqueta: "QF2", local: wrap(r[3], "4.º"), visitante: wrap(r[4], "5.º") },
      { etiqueta: "QF3", local: wrap(r[1], "2.º"), visitante: wrap(r[6], "7.º") },
      { etiqueta: "QF4", local: wrap(r[2], "3.º"), visitante: wrap(r[5], "6.º") },
    ],
  };
}

export function validarCrucesEliminatoria(
  cruces: { localId: number; visitanteId: number }[],
): { ok: true } | { ok: false; error: string } {
  const vistos = new Set<number>();
  for (const c of cruces) {
    if (c.localId === c.visitanteId) {
      return { ok: false, error: "Un equipo no puede enfrentarse a sí mismo." };
    }
    if (vistos.has(c.localId) || vistos.has(c.visitanteId)) {
      return { ok: false, error: "Hay un equipo repetido en la ronda inicial." };
    }
    vistos.add(c.localId);
    vistos.add(c.visitanteId);
  }
  return { ok: true };
}

export interface NodoCascadaAfectado {
  serieId: string;
  etiqueta: string;
  tieneResultado: boolean;
  resumen: string;
}

export function evaluarImpactoCascada(
  series: SerieTorneo[],
  serieId: string,
  nuevoGanadorId: number | null,
): { requiereCascada: boolean; nodosAfectados: NodoCascadaAfectado[] } {
  const actual = series.find((s) => s.id === serieId);
  if (!actual || actual.fase !== "ELIMINATORIA") {
    return { requiereCascada: false, nodosAfectados: [] };
  }

  const resActual = resumirSerie(actual);
  if (resActual.ganadorSerieId === null || resActual.ganadorSerieId === nuevoGanadorId) {
    return { requiereCascada: false, nodosAfectados: [] };
  }

  const porId = new Map(series.map((s) => [s.id, s]));
  const nodosAfectados: NodoCascadaAfectado[] = [];
  let cursor = actual;
  let tieneHijoConResultado = false;
  const visitados = new Set<string>([actual.id]);

  while (cursor.siguienteSerieId && !visitados.has(cursor.siguienteSerieId)) {
    const hijo = porId.get(cursor.siguienteSerieId);
    if (!hijo) break;
    visitados.add(hijo.id);
    const resHijo = resumirSerie(hijo);
    const tieneRes = resHijo.duelosJugados > 0;
    if (tieneRes) tieneHijoConResultado = true;

    const detalleDuelos = hijo.duelos
      .filter((d) => d.situacion === "JUGADO" || d.situacion === "WO")
      .map((d) => `D${d.orden}: ${formatearMarcadorSets(d)}`)
      .join(", ");

    nodosAfectados.push({
      serieId: hijo.id,
      etiqueta: `${cursor.etiquetaLlave ?? cursor.id} → ${hijo.etiquetaLlave ?? hijo.id}`,
      tieneResultado: tieneRes,
      resumen: tieneRes
        ? `${resHijo.duelosJugados}/${resHijo.duelosTotal} jugados · ${detalleDuelos}`
        : "sin resultado, se resetea participante",
    });
    cursor = hijo;
  }

  return {
    requiereCascada: tieneHijoConResultado,
    nodosAfectados,
  };
}
