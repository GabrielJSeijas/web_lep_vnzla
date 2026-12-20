import type {
  BloqueHorario,
  EstadoLlave,
  FasePartido,
  RondaEliminatoria,
  SlotSiguiente,
} from "@/lib/fase2/tipos";

export type PosicionJugador = "DRIVE" | "REVES" | "INDISTINTO";
export type EstadoJugadorNomina = "PENDIENTE" | "APROBADO" | "RECHAZADO";
export type SituacionDuelo = "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";
export type EstadoSerie = "PENDIENTE" | "EN_CURSO" | "COMPLETADA";
export type EstadoConflictoSerie =
  | "NINGUNO"
  | "CONFLICTO_PENDIENTE"
  | "EXCEPCION_CONFIRMADA";

export interface JugadorNomina {
  id: number;
  equipoId: number;
  nombre: string;
  cedula: string;
  categoriaDeclaradaId: number | null;
  categoriaDeclaradaNombre?: string | null;
  posicion: PosicionJugador | null;
  /** TODO(back): Jugador.estado aún no existe en schema.prisma (se asume APROBADO por defecto). */
  estado: EstadoJugadorNomina;
  notaRechazo?: string | null;
  altaExpress?: boolean;
}

export interface SetMarcador {
  local: number;
  visitante: number;
}

export interface ResultadoDueloSnapshot {
  situacion: SituacionDuelo;
  sets: SetMarcador[];
  ganadorId: number | null;
}

export interface ResultadoDueloOverlay extends ResultadoDueloSnapshot {
  resultadoAnterior?: ResultadoDueloSnapshot | null;
}

export interface DueloSerie {
  /** ID real de Partido (> 0) o ID sintético negativo (< 0) cuando es overlay TODO(back). */
  id: number;
  /** Orden dentro de la serie inseparable (1 = D1, 2 = D2, 3 = D3). */
  orden: 1 | 2 | 3;
  horaEstimada: string | null;
  situacion: SituacionDuelo;
  ganadorId: number | null;
  sets: SetMarcador[];
  /** TODO(back): alineación por duelo pendiente en schema.prisma. */
  jugadoresLocalIds: number[];
  /** TODO(back): alineación por duelo pendiente en schema.prisma. */
  jugadoresVisitanteIds: number[];
  sinAlineacion?: boolean;
  resultadoAnterior?: ResultadoDueloSnapshot | null;
}

export interface EquipoEnSerie {
  id: number;
  nombre: string;
  /** true cuando representa un ganador pendiente (ej. "Gan. SF1"). */
  placeholder?: boolean;
}

export interface SerieTorneo {
  id: string;
  edicionId: number;
  categoriaId: number;
  categoriaNombre: string;
  fase: FasePartido;
  /** TODO(back): Equipo.grupo pendiente de migración 20261219215343_f2_grupos_y_series. */
  grupo: string | null;
  jornada: number;
  ronda: RondaEliminatoria | null;
  etiquetaLlave: string | null;
  siguienteSerieId: string | null;
  slotSiguiente: SlotSiguiente | null;
  versionLlave: number;
  estadoLlave: EstadoLlave;
  esVigente: boolean;
  local: EquipoEnSerie | null;
  visitante: EquipoEnSerie | null;
  bloqueHorarioId: number | null;
  fecha: string | null; // YYYY-MM-DD
  horaInicio: string | null; // HH:mm
  horaFin: string | null; // HH:mm
  cancha: string | null;
  duelos: DueloSerie[];
  /** TODO(back): estado persistido de conflicto pendiente vs excepción confirmada. */
  estadoConflicto: EstadoConflictoSerie;
  excepcionMotivo?: string | null;
}

export interface EquipoResumen {
  id: number;
  nombre: string;
  categoriaId: number;
  retirado?: boolean;
  jugadoresAprobados?: number;
}

export interface CategoriaTorneoResumen {
  id: number;
  nombre: string;
  codigo: string;
  equiposAprobados: number;
  equipos: EquipoResumen[];
}

export interface GrupoBorrador {
  letra: string;
  equipoIds: number[];
  desactualizado: boolean;
}

export interface ConfigGrupoCategoria {
  categoriaId: number;
  categoriaNombre: string;
  incluir: boolean;
  equiposAprobados: number;
  numGrupos: number;
  jornadas: number;
}

export interface FechaJornadaConfig {
  jornada: number;
  fecha: string; // YYYY-MM-DD
}

export interface ConfigHorariosParada {
  horaInicio: string; // "10:30"
  horaFin: string; // "21:00"
  numCanchas: number;
  duracionSerieMin: number; // 210
  duracionPartidoMin: number; // 70
  fechasPorJornada: FechaJornadaConfig[];
}

export type BloqueHorarioOverlay = Omit<BloqueHorario, "fecha"> & {
  fecha: string; // YYYY-MM-DD
};

export interface ConflictoCelda {
  tipo: "CANCHA_OCUPADA" | "EQUIPO_OCUPADO";
  serieId: string;
  otraSerieId: string;
  otraSerieLabel: string;
  detalle: string;
}

/** 1 Pts · 2 SG · 3 PG−PP · 4 SF−SC · 5 GF−GC · 6 Enfrentamiento directo · 7 Alfabético */
export type CriterioDesempate = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface DesempateExplicado {
  criterio: CriterioDesempate;
  titulo: string;
  detalle: string;
  rivales: string[];
  esTripleOMas: boolean;
}

export interface FilaTablaExplicada {
  equipoId: number;
  equipo: string;
  grupo: string | null;
  retirado: boolean;
  pj: number;
  pg: number;
  pp: number;
  difPartidos: number;
  sg: number;
  sf: number;
  sc: number;
  difSets: number;
  gf: number;
  gc: number;
  difJuegos: number;
  puntos: number;
  posicion: number;
  /** TODO(back): mover el cálculo de `desempateAplicado` a src/server/services/standings.ts. */
  desempateAplicado: DesempateExplicado | null;
}

export interface VersionLlaveUI {
  version: number;
  estado: EstadoLlave;
  vigente: boolean;
  creadaEn: string;
  /** TODO(back): VersionLlave aún no expone autor ni motivo por versión. */
  autor?: string;
  motivo?: string;
}

export interface TicketOverlay {
  id: string;
  edicionId: number;
  categoriaId: number | null;
  serieId: string | null;
  tipo: string;
  mensaje: string;
  motivo: string;
  creadoEn: string;
  usuario: string;
}

export interface EstadoGruposCategoriaOverlay {
  grupos: GrupoBorrador[];
  numJornadas: number;
  estadoBorrador: EstadoLlave;
  seriesDraft: SerieTorneo[];
  ultimaModificacion: string;
}

export interface AsignacionSerieOverlay {
  bloqueHorarioId: number | null;
  fecha: string | null;
  horaInicio: string | null;
  horaFin: string | null;
  cancha: string | null;
  estadoConflicto: EstadoConflictoSerie;
  excepcionMotivo: string | null;
}

export interface AlineacionDueloOverlay {
  jugadoresLocalIds: number[];
  jugadoresVisitanteIds: number[];
  sinAlineacion?: boolean;
}

export interface VersionEliminatoriaMetaOverlay {
  autor: string;
  motivo: string;
  creadaEn: string;
}

export interface EstadoEliminatoriaCategoriaOverlay {
  estado?: EstadoLlave;
  versionVigente?: number;
  versionesMeta: Record<number, VersionEliminatoriaMetaOverlay>;
  /** Snapshot UI para versiones/reaperturas y cruces 2/3 cuando la BD no modela serieId. */
  seriesPorVersion: Record<number, SerieTorneo[]>;
}

/**
 * Estado temporal estrictamente indexado por `edicionId` en `sessionStorage`.
 * Cubre exclusivamente brechas `TODO(back)` sin fugas entre paradas.
 */
export interface OverlayParada {
  edicionId: number;
  gruposPorCategoria: Record<number, EstadoGruposCategoriaOverlay>;
  /** TODO(back): categorías cuyo borrador de BD fue descartado localmente mientras no exista export de `descartarBorrador`. */
  categoriasDescartadas: number[];
  configHorarios: ConfigHorariosParada | null;
  bloquesOverlay: BloqueHorarioOverlay[];
  asignacionesOverlay: Record<string, AsignacionSerieOverlay>;
  alineacionesPorDuelo: Record<string, AlineacionDueloOverlay>;
  resultadosOverlay: Record<string, ResultadoDueloOverlay>;
  jugadoresExpress: JugadorNomina[];
  eliminatoriasPorCategoria: Record<number, EstadoEliminatoriaCategoriaOverlay>;
  tickets: TicketOverlay[];
}

export interface ResumenSerie {
  duelosJugados: number;
  duelosTotal: number;
  victoriasLocal: number;
  victoriasVisitante: number;
  puntosLocal: number;
  puntosVisitante: number;
  estadoSerie: EstadoSerie;
  ganadorSerieId: number | null;
  marcadorTexto: string;
}

export type VistaPreviaCategoria = {
  reparto: number[];
  repartoTexto: string;
  seriesTotal: number;
  partidosTotal: number;
  hayImpar: boolean;
  alertaJornadas: "EXACTA" | "MENOR" | "MAYOR";
  avisos: string[];
};

export interface CapacidadHorariosResultado {
  bloquesPorDia: number;
  bloquesDetalle: { orden: number; horaInicio: string; horaFin: string }[];
  seriesPorDia: number;
  partidosPorDia: number;
  seriesAUbicar: number;
  capacidadTotal: number;
  holgura: number;
  faltan: number;
  suficiente: boolean;
}
