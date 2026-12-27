import "server-only";
import type { PartidoFixtureEquipo } from "@/components/jornadas/DrawerFixtureEquipo";
import { nombreEquipo } from "@/lib/formato";
import {
  ETIQUETA_TIEBREAK_DESEMPATE,
  normalizarFormatoTorneo,
  type FormatoTorneo,
} from "@/lib/jornadas/formato-torneo";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";
import { calcularGanadorDuelo } from "@/lib/jornadas/serie-validacion";
import { db } from "../db";
import { computeStandings, type PartidoTabla } from "../services/standings";
import { calcularTablas, type TablaCategoria } from "./tablas";

/**
 * Consultas del área de equipo. Reglas:
 *  - El equipo sale SIEMPRE de la sesión (Equipo.usuarioId), nunca de la URL.
 *  - Solo se leen datos de la edición en la que el equipo está inscrito.
 *  - De los jugadores solo se leen nombre y apellido (y estado en la nómina propia).
 *  - Los partidos son siempre vigentes y oficiales; si las jornadas no están
 *    publicadas, el calendario y los grupos salen vacíos.
 *  - Sin caché compartida: cada llamada va a la base.
 */

// ───────────────────────────── Contrato compartido ─────────────────────────────

export type SituacionSerie = "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";

export interface MiEquipo {
  id: number;
  nombre: string;
  sufijo: string;
  grupo: string;
  logoUrl: string | null;
  situacion: string;
  categoriaId: number;
  edicionId: number;
  posicionFinal: number | null;
  multiplesGruposEnCategoria: boolean;
  empresa: { nombre: string; marca: string | null; logoUrl: string | null };
  categoria: { id: number; nombre: string; codigo: string };
  edicion: {
    id: number;
    ciudad: string;
    numero: number;
    temporada: number;
    formato: FormatoTorneo;
    situacion: string;
    estadoJornadas: string;
    estado: { nombre: string };
  };
}

export interface FilaGrupoEquipo {
  equipoId: number;
  nombre: string;
  logoUrl: string | null;
  posicion: number;
  pj: number;
  pg: number;
  pp: number;
  /** Series ganadas. */
  sg: number;
  sf: number;
  sc: number;
  gf: number;
  gc: number;
  puntos: number;
  retirado: boolean;
}

export interface GrupoConTablaEquipo {
  letra: string;
  filas: FilaGrupoEquipo[];
}

export interface CategoriaConGruposEquipo {
  id: number;
  nombre: string;
  codigo: string;
  multiplesGrupos: boolean;
  grupos: GrupoConTablaEquipo[];
}

export interface SerieResumenEquipo {
  /** Id del partido base (ordenEnSerie 1): clave para abrir el visor de la serie. */
  partidoId: number;
  serieId: string | null;
  categoriaId: number;
  categoriaNombre: string;
  grupo: string;
  multiplesGrupos: boolean;
  jornada: number;
  /** YYYY-MM-DD si existe. */
  fecha: string | null;
  /** "10:30", "14:00", "17:30" o "20:00". */
  hora: string | null;
  cancha: string | null;
  fase: "GRUPOS" | "ELIMINATORIA";
  ronda: "SEMIFINAL" | "TERCER_PUESTO" | "FINAL" | null;
  etiqueta: string | null;
  situacion: SituacionSerie;
  localId: number | null;
  localNombre: string | null;
  localLogo: string | null;
  visitanteId: number | null;
  visitanteNombre: string | null;
  visitanteLogo: string | null;
  reglaLocal: string | null;
  reglaVisitante: string | null;
  ganadorId: number | null;
  /** "2–1", "2–0", "1–1" o null si aún no hay duelos cerrados. */
  marcador: string | null;
  /** En Regiones: la serie quedó 1–1 y tiene supertie de desempate. */
  tieneTiebreakDesempate: boolean;
  ganadorTiebreakId: number | null;
}

export interface DueloDetalleEquipo {
  orden: number;
  situacion: SituacionSerie;
  ganadorId: number | null;
  /** Solo nombres. */
  localJugadores: string[];
  visitanteJugadores: string[];
  sets: { numero: number; juegosLocal: number; juegosVisitante: number; superTiebreak: boolean }[];
}

export interface SerieDetalleEquipo extends SerieResumenEquipo {
  formato: FormatoTorneo;
  duelos: DueloDetalleEquipo[];
  tiebreakDesempate: {
    situacion: SituacionSerie;
    ganadorId: number | null;
    juegosLocal: number | null;
    juegosVisitante: number | null;
  } | null;
}

export interface RivalResumenEquipo {
  equipoId: number;
  nombre: string;
  logoUrl: string | null;
  grupo: string;
  posicion: number;
  pj: number;
  pg: number;
  pp: number;
  puntos: number;
  retirado: boolean;
  /** Enfrentamiento directo contra mi equipo, si existe. */
  cruceConmigo: {
    partidoId: number;
    jornada: number;
    hora: string | null;
    cancha: string | null;
    fase: "GRUPOS" | "ELIMINATORIA";
    etiqueta: string | null;
    resultado: "GANADO" | "PERDIDO" | "EMPATE" | "PENDIENTE";
    marcador: string | null;
  } | null;
}

// ───────────────────────────── Mi equipo y nómina ─────────────────────────────

const SITUACIONES_ACTIVAS = ["APROBADO", "RETIRADO"] as const;

const equipoSelect = {
  id: true,
  sufijo: true,
  grupo: true,
  logoUrl: true,
  situacion: true,
  categoriaId: true,
  edicionId: true,
  posicionFinal: true,
  empresa: { select: { nombre: true, marca: true, logoUrl: true } },
  categoria: { select: { id: true, nombre: true, codigo: true } },
  edicion: {
    select: {
      id: true,
      ciudad: true,
      numero: true,
      temporada: true,
      formato: true,
      situacion: true,
      estadoJornadas: true,
      estado: { select: { nombre: true } },
    },
  },
} as const;

export async function getMiEquipo(usuarioId: number): Promise<MiEquipo | null> {
  const e = await db.equipo.findUnique({ where: { usuarioId }, select: equipoSelect });
  if (!e) return null;
  const gruposDeLaCategoria = await db.equipo.findMany({
    where: { edicionId: e.edicionId, categoriaId: e.categoriaId, situacion: { in: [...SITUACIONES_ACTIVAS] } },
    distinct: ["grupo"],
    select: { grupo: true },
  });
  return {
    id: e.id,
    nombre: nombreEquipo(e),
    sufijo: e.sufijo,
    grupo: e.grupo,
    logoUrl: e.logoUrl ?? e.empresa.logoUrl ?? null,
    situacion: e.situacion,
    categoriaId: e.categoriaId,
    edicionId: e.edicionId,
    posicionFinal: e.posicionFinal,
    multiplesGruposEnCategoria: gruposDeLaCategoria.length > 1,
    empresa: e.empresa,
    categoria: e.categoria,
    edicion: { ...e.edicion, formato: normalizarFormatoTorneo(e.edicion.formato) },
  };
}

/** Nómina del propio equipo: nombre visible y estado (sin datos personales). */
export async function getMiNomina(equipoId: number) {
  const filas = await db.jugador.findMany({
    where: { equipoId },
    orderBy: { id: "asc" },
    select: { id: true, nombre: true, apellido: true, estado: true, notaRechazo: true },
  });
  return filas.map((j) => ({
    id: j.id,
    nombre: nombreVisible(j),
    estado: j.estado,
    notaRechazo: j.notaRechazo,
  }));
}

function nombreVisible(j: { nombre: string; apellido: string | null }) {
  return [j.nombre, j.apellido].filter((x) => x && x.trim()).join(" ").trim();
}

/** Categorías con equipos en la edición del equipo (la suya primero). */
export async function getCategoriasDeMiEdicion(mi: MiEquipo) {
  const filas = await db.equipo.findMany({
    where: { edicionId: mi.edicionId, situacion: { in: [...SITUACIONES_ACTIVAS] } },
    distinct: ["categoriaId"],
    select: { categoria: { select: { id: true, nombre: true, orden: true } } },
  });
  return filas.map((f) => f.categoria).sort((a, b) => a.orden - b.orden);
}

export async function getTablasDeMiEdicion(mi: MiEquipo): Promise<TablaCategoria[]> {
  return calcularTablas(mi.edicionId);
}

const partidoSelect = {
  id: true,
  categoriaId: true,
  jornada: true,
  fecha: true,
  hora: true,
  cancha: true,
  situacion: true,
  esFinal: true,
  ganadorId: true,
  localId: true,
  visitanteId: true,
  local: { select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
  visitante: { select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
  sets: { orderBy: { numero: "asc" }, select: { numero: true, juegosLocal: true, juegosVisitante: true } },
} as const;

/** Calendario de la edición del equipo (todas las categorías), ordenado por jornada y hora. */
export async function getCalendarioDeMiEdicion(mi: MiEquipo, categoriaId?: number) {
  const partidos = await db.partido.findMany({
    where: {
      edicionId: mi.edicionId,
      esVigente: true,
      estadoLlave: "OFICIAL",
      ...(categoriaId ? { categoriaId } : {}),
    },
    orderBy: [{ jornada: "asc" }, { fecha: "asc" }, { hora: "asc" }, { id: "asc" }],
    select: partidoSelect,
  });
  return partidos.map((p) => ({
    ...p,
    nombreLocal: p.local ? nombreEquipo(p.local) : "Por definir",
    nombreVisitante: p.visitante ? nombreEquipo(p.visitante) : "Por definir",
  }));
}
export type PartidoEquipo = Awaited<ReturnType<typeof getCalendarioDeMiEdicion>>[number];

/** Posición actual del equipo dentro de su categoría (1 = primero), o null. */
export function posicionDe(tablas: TablaCategoria[], mi: MiEquipo) {
  const filas = tablas.find((t) => t.categoriaId === mi.categoriaId)?.filas ?? [];
  const i = filas.findIndex((f) => f.equipoId === mi.id);
  return i >= 0 ? { lugar: i + 1, de: filas.length, fila: filas[i] } : null;
}

/** Interpreta el filtro ?categoria=: solo vale una categoría que exista en la edición del equipo. */
export function categoriaElegida(valor: string | string[] | undefined, permitidas: { id: number }[], porDefecto: number) {
  const n = Number(Array.isArray(valor) ? valor[0] : valor);
  return permitidas.some((c) => c.id === n) ? n : porDefecto;
}

// ───────────────────────── Lógica pura de series y grupos ─────────────────────────

/** Fila de partido con lo mínimo que necesitan los cálculos (se puede armar a mano en pruebas). */
export interface PartidoFila {
  id: number;
  categoriaId: number;
  grupo: string;
  serieId: string | null;
  ordenEnSerie: number;
  jornada: number;
  localId: number | null;
  visitanteId: number | null;
  reglaLocal: string | null;
  reglaVisitante: string | null;
  fecha: Date | null;
  hora: string | null;
  cancha: string | null;
  etiqueta: string | null;
  fase: "GRUPOS" | "ELIMINATORIA";
  ronda: "SEMIFINAL" | "TERCER_PUESTO" | "FINAL" | null;
  situacion: SituacionSerie;
  ganadorId: number | null;
  sets: { numero: number; juegosLocal: number; juegosVisitante: number; superTiebreak: boolean }[];
  alineacion?: {
    lado: "LOCAL" | "VISITANTE";
    equipoId: number;
    jugador: { nombre: string; apellido: string | null };
  }[];
}

export interface EquipoFila {
  id: number;
  nombre: string;
  logoUrl: string | null;
  categoriaId: number;
  categoriaNombre: string;
  categoriaCodigo: string;
  categoriaOrden: number;
  grupo: string;
  retirado: boolean;
}

export interface SerieAgrupada {
  base: PartidoFila;
  duelos: PartidoFila[];
  tiebreak: PartidoFila | null;
}

export interface ContextoSeries {
  formato: FormatoTorneo;
  equipos: Map<number, EquipoFila>;
  /** Por categoría: ¿tiene más de un grupo? */
  multiplesGrupos: Map<number, boolean>;
}

export function armarContexto(formato: FormatoTorneo, equipos: EquipoFila[]): ContextoSeries {
  const gruposPorCategoria = new Map<number, Set<string>>();
  for (const e of equipos) {
    const s = gruposPorCategoria.get(e.categoriaId) ?? new Set<string>();
    s.add(e.grupo);
    gruposPorCategoria.set(e.categoriaId, s);
  }
  return {
    formato,
    equipos: new Map(equipos.map((e) => [e.id, e])),
    multiplesGrupos: new Map([...gruposPorCategoria].map(([id, g]) => [id, g.size > 1])),
  };
}

const esTiebreak = (p: PartidoFila) => p.etiqueta === ETIQUETA_TIEBREAK_DESEMPATE;
const estaCerrado = (p: PartidoFila) => p.situacion === "JUGADO" || p.situacion === "WO";

function fechaIso(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

/** Junta los partidos de cada serie (por serieId). Un partido sin serieId es una serie de un solo duelo. */
export function agruparSeries(partidos: PartidoFila[]): SerieAgrupada[] {
  const porClave = new Map<string, PartidoFila[]>();
  for (const p of partidos) {
    const clave = p.serieId ? `s:${p.serieId}` : `p:${p.id}`;
    porClave.set(clave, [...(porClave.get(clave) ?? []), p]);
  }
  const series: SerieAgrupada[] = [];
  for (const filas of porClave.values()) {
    const duelos = filas.filter((p) => !esTiebreak(p)).sort((a, b) => a.ordenEnSerie - b.ordenEnSerie || a.id - b.id);
    const tiebreak = filas.find(esTiebreak) ?? null;
    const base = duelos[0];
    if (!base) continue; // un tie-break suelto no forma serie
    series.push({ base, duelos, tiebreak });
  }
  return series;
}

/** Ganador de un duelo: el guardado, o el que sale de los sets. */
function ganadorDelDuelo(p: PartidoFila): number | null {
  if (!estaCerrado(p)) return null;
  const { localId, visitanteId } = p;
  if (localId === null || visitanteId === null) return null;
  if (p.ganadorId === localId || p.ganadorId === visitanteId) return p.ganadorId;
  if (p.situacion === "WO") return null;
  return calcularGanadorDuelo(
    p.sets.map((s) => ({ local: s.juegosLocal, visitante: s.juegosVisitante })),
    localId,
    visitanteId,
  );
}

function resumirSerie(s: SerieAgrupada, ctx: ContextoSeries): SerieResumenEquipo {
  const { base, duelos, tiebreak } = s;
  const localId = base.localId;
  const visitanteId = base.visitanteId;
  const cerrados = duelos.filter(estaCerrado);
  const ganadores = cerrados.map(ganadorDelDuelo);
  const winsLocal = ganadores.filter((g) => g !== null && g === localId).length;
  const winsVis = ganadores.filter((g) => g !== null && g === visitanteId).length;

  // Un partido suelto (sin serie) se resume por sets; una serie, por duelos ganados.
  let marcador: string | null = null;
  let ganadorId: number | null = null;
  const esSuelto = !base.serieId;
  if (esSuelto) {
    const unico = duelos[0]!;
    if (estaCerrado(unico)) {
      const setsL = unico.sets.filter((x) => x.juegosLocal > x.juegosVisitante).length;
      const setsV = unico.sets.filter((x) => x.juegosVisitante > x.juegosLocal).length;
      marcador = unico.sets.length ? `${setsL}–${setsV}` : null;
      ganadorId = ganadorDelDuelo(unico);
    }
  } else {
    if (cerrados.length > 0) marcador = `${winsLocal}–${winsVis}`;
    if (winsLocal >= 2 && winsLocal > winsVis) ganadorId = localId;
    else if (winsVis >= 2 && winsVis > winsLocal) ganadorId = visitanteId;
  }

  const tbCerrado = tiebreak && estaCerrado(tiebreak) ? tiebreak : null;
  const ganadorTiebreakId =
    tbCerrado && (tbCerrado.ganadorId === localId || tbCerrado.ganadorId === visitanteId) ? tbCerrado.ganadorId : null;
  if (ganadorId === null && !esSuelto && winsLocal === 1 && winsVis === 1 && ganadorTiebreakId !== null) {
    ganadorId = ganadorTiebreakId;
  }

  const activos = duelos.filter((d) => d.situacion !== "ANULADO");
  const empateEnEspera = !esSuelto && winsLocal === 1 && winsVis === 1 && ctx.formato === "INTERIOR" && ganadorTiebreakId === null;
  let situacion: SituacionSerie;
  if (duelos.length > 0 && activos.length === 0) situacion = "ANULADO";
  else if (ganadorId !== null) situacion = cerrados.length > 0 && cerrados.every((d) => d.situacion === "WO") ? "WO" : "JUGADO";
  else if (activos.length > 0 && activos.every(estaCerrado) && !empateEnEspera) situacion = "JUGADO";
  else situacion = "PROGRAMADO";

  const local = localId !== null ? ctx.equipos.get(localId) : undefined;
  const visitante = visitanteId !== null ? ctx.equipos.get(visitanteId) : undefined;
  const categoria = [...ctx.equipos.values()].find((e) => e.categoriaId === base.categoriaId);

  return {
    partidoId: base.id,
    serieId: base.serieId,
    categoriaId: base.categoriaId,
    categoriaNombre: categoria?.categoriaNombre ?? "",
    grupo: base.grupo,
    multiplesGrupos: ctx.multiplesGrupos.get(base.categoriaId) ?? false,
    jornada: base.jornada,
    fecha: fechaIso(base.fecha),
    hora: base.hora,
    cancha: base.cancha,
    fase: base.fase,
    ronda: base.ronda,
    etiqueta: base.etiqueta,
    situacion,
    localId,
    localNombre: local?.nombre ?? null,
    localLogo: local?.logoUrl ?? null,
    visitanteId,
    visitanteNombre: visitante?.nombre ?? null,
    visitanteLogo: visitante?.logoUrl ?? null,
    reglaLocal: base.reglaLocal,
    reglaVisitante: base.reglaVisitante,
    ganadorId,
    marcador,
    tieneTiebreakDesempate: tiebreak !== null,
    ganadorTiebreakId,
  };
}

const ordenSeries = (a: SerieResumenEquipo, b: SerieResumenEquipo) =>
  a.jornada - b.jornada ||
  (a.fecha ?? "").localeCompare(b.fecha ?? "") ||
  (a.hora ?? "").localeCompare(b.hora ?? "") ||
  a.partidoId - b.partidoId;

/** Resumen de todas las series de la edición, ordenadas por jornada, fecha y hora. */
export function resumirSeries(partidos: PartidoFila[], ctx: ContextoSeries): SerieResumenEquipo[] {
  return agruparSeries(partidos)
    .map((s) => resumirSerie(s, ctx))
    .sort(ordenSeries);
}

function detalleDeSerie(s: SerieAgrupada, resumen: SerieResumenEquipo, ctx: ContextoSeries): SerieDetalleEquipo {
  const nombres = (p: PartidoFila, lado: "LOCAL" | "VISITANTE") =>
    (p.alineacion ?? [])
      .filter((a) => a.lado === lado)
      .map((a) => nombreVisible(a.jugador))
      .filter(Boolean);
  const duelos: DueloDetalleEquipo[] = s.duelos.map((d) => ({
    orden: d.ordenEnSerie,
    situacion: d.situacion,
    ganadorId: ganadorDelDuelo(d),
    localJugadores: nombres(d, "LOCAL"),
    visitanteJugadores: nombres(d, "VISITANTE"),
    sets: [...d.sets].sort((a, b) => a.numero - b.numero).map((x) => ({ ...x })),
  }));
  const tb = s.tiebreak;
  const setTb = tb ? [...tb.sets].sort((a, b) => a.numero - b.numero)[0] : undefined;
  return {
    ...resumen,
    formato: ctx.formato,
    duelos,
    tiebreakDesempate: tb
      ? {
          situacion: tb.situacion,
          ganadorId: estaCerrado(tb) ? tb.ganadorId : null,
          juegosLocal: setTb?.juegosLocal ?? null,
          juegosVisitante: setTb?.juegosVisitante ?? null,
        }
      : null,
  };
}

/** Detalle de cada serie, indexado por el id del partido base. */
export function detallarSeries(partidos: PartidoFila[], ctx: ContextoSeries): Record<number, SerieDetalleEquipo> {
  const salida: Record<number, SerieDetalleEquipo> = {};
  for (const s of agruparSeries(partidos)) {
    const resumen = resumirSerie(s, ctx);
    salida[resumen.partidoId] = detalleDeSerie(s, resumen, ctx);
  }
  return salida;
}

/** Tablas por categoría y grupo (solo fase de grupos). El supertie de desempate no suma partido ni set. */
export function construirGrupos(equipos: EquipoFila[], partidos: PartidoFila[]): CategoriaConGruposEquipo[] {
  const porCategoria = new Map<number, EquipoFila[]>();
  for (const e of equipos) porCategoria.set(e.categoriaId, [...(porCategoria.get(e.categoriaId) ?? []), e]);

  const categorias = [...porCategoria].map(([id, lista]) => {
    const primero = lista[0]!;
    const letras = [...new Set(lista.map((e) => e.grupo))].sort((a, b) => a.localeCompare(b));
    const grupos: GrupoConTablaEquipo[] = letras.map((letra) => {
      const delGrupo = lista.filter((e) => e.grupo === letra);
      const ids = new Set(delGrupo.map((e) => e.id));
      const delTorneo: PartidoTabla[] = partidos
        .filter(
          (p): p is PartidoFila & { localId: number; visitanteId: number } =>
            p.fase === "GRUPOS" &&
            p.categoriaId === id &&
            p.localId !== null &&
            p.visitanteId !== null &&
            ids.has(p.localId) &&
            ids.has(p.visitanteId),
        )
        .map((p) => ({
          localId: p.localId,
          visitanteId: p.visitanteId,
          jornada: p.jornada,
          serieId: p.serieId ?? undefined,
          situacion: p.situacion,
          ganadorId: p.ganadorId,
          sets: p.sets.map((x) => ({ juegosLocal: x.juegosLocal, juegosVisitante: x.juegosVisitante })),
          esTiebreakDesempate: esTiebreak(p),
        }));
      const filas = computeStandings(
        delGrupo.map((e) => ({ id: e.id, nombre: e.nombre, retirado: e.retirado })),
        delTorneo,
      );
      const porId = new Map(delGrupo.map((e) => [e.id, e]));
      return {
        letra,
        filas: filas.map((f, i) => ({
          equipoId: f.equipoId,
          nombre: f.equipo,
          logoUrl: porId.get(f.equipoId)?.logoUrl ?? null,
          posicion: i + 1,
          pj: f.jugados,
          pg: f.ganados,
          pp: f.perdidos,
          sg: f.seriesGanadas,
          sf: f.setsFavor,
          sc: f.setsContra,
          gf: f.juegosFavor,
          gc: f.juegosContra,
          puntos: f.puntos,
          retirado: f.retirado,
        })),
      };
    });
    return {
      id,
      nombre: primero.categoriaNombre,
      codigo: primero.categoriaCodigo,
      orden: primero.categoriaOrden,
      multiplesGrupos: letras.length > 1,
      grupos,
    };
  });

  return categorias
    .sort((a, b) => a.orden - b.orden || a.id - b.id)
    .map((c) => ({ id: c.id, nombre: c.nombre, codigo: c.codigo, multiplesGrupos: c.multiplesGrupos, grupos: c.grupos }));
}

function resultadoDesde(s: SerieResumenEquipo, equipoId: number): "GANADO" | "PERDIDO" | "EMPATE" | "PENDIENTE" {
  if (s.ganadorId !== null) return s.ganadorId === equipoId ? "GANADO" : "PERDIDO";
  if (s.situacion === "JUGADO" || s.situacion === "WO") return "EMPATE";
  return "PENDIENTE";
}

/** Marcador visto desde un equipo: sus duelos primero. */
function marcadorDesde(s: SerieResumenEquipo, equipoId: number): string | null {
  if (!s.marcador) return null;
  if (s.localId === equipoId) return s.marcador;
  const [a, b] = s.marcador.split("–");
  return a !== undefined && b !== undefined ? `${b}–${a}` : s.marcador;
}

/** Calendario de cada equipo de la edición, listo para el panel lateral de enfrentamientos. */
export function armarFixture(series: SerieResumenEquipo[]): Record<number, PartidoFixtureEquipo[]> {
  const salida: Record<number, PartidoFixtureEquipo[]> = {};
  for (const s of series) {
    const lados = [
      { id: s.localId, rival: { nombre: s.visitanteNombre, logo: s.visitanteLogo, regla: s.reglaVisitante } },
      { id: s.visitanteId, rival: { nombre: s.localNombre, logo: s.localLogo, regla: s.reglaLocal } },
    ];
    for (const lado of lados) {
      if (lado.id === null) continue;
      const rivalNombre =
        lado.rival.nombre ??
        (lado.rival.regla ? etiquetaReglaPosicion(lado.rival.regla, { multiplesGrupos: s.multiplesGrupos }) : null);
      (salida[lado.id] ??= []).push({
        id: s.partidoId,
        jornada: s.jornada,
        hora: s.hora,
        cancha: s.cancha,
        fase: s.fase,
        etiqueta: s.etiqueta,
        rivalNombre,
        rivalLogo: lado.rival.logo,
        marcador: marcadorDesde(s, lado.id),
        resultado: resultadoDesde(s, lado.id),
      });
    }
  }
  return salida;
}

/** Rivales del grupo de mi equipo, con su posición y el cruce directo conmigo. */
export function getRivalesDeMiGrupo(
  mi: MiEquipo,
  grupos: CategoriaConGruposEquipo[],
  series: SerieResumenEquipo[],
): RivalResumenEquipo[] {
  const categoria = grupos.find((c) => c.id === mi.categoriaId);
  const grupo = categoria?.grupos.find((g) => g.filas.some((f) => f.equipoId === mi.id));
  if (!grupo) return [];
  return grupo.filas
    .filter((f) => f.equipoId !== mi.id)
    .map((f) => {
      const cruces = series
        .filter(
          (s) =>
            (s.localId === mi.id && s.visitanteId === f.equipoId) ||
            (s.visitanteId === mi.id && s.localId === f.equipoId),
        )
        .sort((a, b) => (a.fase === b.fase ? ordenSeries(a, b) : a.fase === "GRUPOS" ? -1 : 1));
      const c = cruces[0];
      return {
        equipoId: f.equipoId,
        nombre: f.nombre,
        logoUrl: f.logoUrl,
        grupo: grupo.letra,
        posicion: f.posicion,
        pj: f.pj,
        pg: f.pg,
        pp: f.pp,
        puntos: f.puntos,
        retirado: f.retirado,
        cruceConmigo: c
          ? {
              partidoId: c.partidoId,
              jornada: c.jornada,
              hora: c.hora,
              cancha: c.cancha,
              fase: c.fase,
              etiqueta: c.etiqueta,
              resultado: resultadoDesde(c, mi.id),
              marcador: marcadorDesde(c, mi.id),
            }
          : null,
      };
    });
}

/** La próxima serie por jugar y la última ya jugada de un equipo. */
export function obtenerResumenProximoYUltimo(
  series: SerieResumenEquipo[],
  miEquipoId: number,
): { proximo: SerieResumenEquipo | null; ultimo: SerieResumenEquipo | null } {
  const mias = series.filter((s) => s.localId === miEquipoId || s.visitanteId === miEquipoId).sort(ordenSeries);
  const proximo = mias.find((s) => s.situacion === "PROGRAMADO") ?? null;
  const jugadas = mias.filter((s) => s.situacion === "JUGADO" || s.situacion === "WO");
  return { proximo, ultimo: jugadas[jugadas.length - 1] ?? null };
}

// ───────────────────────────── Lectura de la base ─────────────────────────────

const setSelect = { orderBy: { numero: "asc" }, select: { numero: true, juegosLocal: true, juegosVisitante: true, superTiebreak: true } } as const;

const partidoSerieSelect = {
  id: true,
  categoriaId: true,
  grupo: true,
  serieId: true,
  ordenEnSerie: true,
  jornada: true,
  localId: true,
  visitanteId: true,
  reglaLocal: true,
  reglaVisitante: true,
  fecha: true,
  hora: true,
  cancha: true,
  etiqueta: true,
  fase: true,
  ronda: true,
  situacion: true,
  ganadorId: true,
  sets: setSelect,
} as const;

const partidoSerieConAlineacionSelect = {
  ...partidoSerieSelect,
  alineacion: {
    select: {
      lado: true,
      equipoId: true,
      jugador: { select: { nombre: true, apellido: true } },
    },
  },
} as const;

const publicada = (mi: MiEquipo) => mi.edicion.estadoJornadas === "PUBLICADAS";

async function cargarEquipos(edicionId: number): Promise<EquipoFila[]> {
  const filas = await db.equipo.findMany({
    where: { edicionId, situacion: { in: [...SITUACIONES_ACTIVAS] } },
    orderBy: { id: "asc" },
    select: {
      id: true,
      sufijo: true,
      categoriaId: true,
      grupo: true,
      situacion: true,
      logoUrl: true,
      empresa: { select: { nombre: true, marca: true, logoUrl: true } },
      categoria: { select: { nombre: true, codigo: true, orden: true } },
    },
  });
  return filas.map((e) => ({
    id: e.id,
    nombre: nombreEquipo(e),
    logoUrl: e.logoUrl ?? e.empresa.logoUrl ?? null,
    categoriaId: e.categoriaId,
    categoriaNombre: e.categoria.nombre,
    categoriaCodigo: e.categoria.codigo,
    categoriaOrden: e.categoria.orden,
    grupo: e.grupo,
    retirado: e.situacion === "RETIRADO",
  }));
}

async function cargarPartidos(
  edicionId: number,
  conAlineacion: boolean,
  filtro: { serieId?: string; id?: number } = {},
): Promise<PartidoFila[]> {
  const where = { edicionId, esVigente: true, estadoLlave: "OFICIAL" as const, ...filtro };
  const orderBy = [{ jornada: "asc" }, { ordenEnSerie: "asc" }, { id: "asc" }] as const;
  if (conAlineacion) {
    return db.partido.findMany({ where, orderBy: [...orderBy], select: partidoSerieConAlineacionSelect });
  }
  return db.partido.findMany({ where, orderBy: [...orderBy], select: partidoSerieSelect });
}

/** Grupos y tablas de todas las categorías de la edición del equipo. */
export async function getGruposDeMiEdicion(mi: MiEquipo): Promise<CategoriaConGruposEquipo[]> {
  if (!publicada(mi)) return [];
  const [equipos, partidos] = await Promise.all([cargarEquipos(mi.edicionId), cargarPartidos(mi.edicionId, false)]);
  return construirGrupos(equipos, partidos);
}

/** Todas las series de la edición (resumen), con logos y reglas de posición. */
export async function getSeriesDeMiEdicion(mi: MiEquipo): Promise<SerieResumenEquipo[]> {
  if (!publicada(mi)) return [];
  const [equipos, partidos] = await Promise.all([cargarEquipos(mi.edicionId), cargarPartidos(mi.edicionId, false)]);
  return resumirSeries(partidos, armarContexto(mi.edicion.formato, equipos));
}

/** Detalle de todas las series ya cargado, por id del partido base: abre el visor al instante. */
export async function getDetallesSeriesDeMiEdicion(mi: MiEquipo): Promise<Record<number, SerieDetalleEquipo>> {
  if (!publicada(mi)) return {};
  const [equipos, partidos] = await Promise.all([cargarEquipos(mi.edicionId), cargarPartidos(mi.edicionId, true)]);
  return detallarSeries(partidos, armarContexto(mi.edicion.formato, equipos));
}

/** Detalle de una serie. Solo si el partido pertenece a la edición del equipo. */
export async function getDetalleSerieEquipo(mi: MiEquipo, partidoIdBase: number): Promise<SerieDetalleEquipo | null> {
  if (!publicada(mi)) return null;
  const base = await db.partido.findFirst({
    where: { id: partidoIdBase, edicionId: mi.edicionId, esVigente: true, estadoLlave: "OFICIAL" },
    select: { id: true, serieId: true },
  });
  if (!base) return null;
  const [equipos, partidos] = await Promise.all([
    cargarEquipos(mi.edicionId),
    cargarPartidos(mi.edicionId, true, base.serieId ? { serieId: base.serieId } : { id: base.id }),
  ]);
  const detalles = Object.values(detallarSeries(partidos, armarContexto(mi.edicion.formato, equipos)));
  return detalles[0] ?? null;
}

/** Enfrentamientos de cada equipo de la edición, para el panel lateral de un equipo. */
export async function getFixturePorEquipoDeMiEdicion(mi: MiEquipo): Promise<Record<number, PartidoFixtureEquipo[]>> {
  return armarFixture(await getSeriesDeMiEdicion(mi));
}
