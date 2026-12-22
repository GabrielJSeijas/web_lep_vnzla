// Tipos de la Fase 2 (Requerimientos_Fase_2.pdf, secciones 2 y 3).
// TODO(contrato Stefano): estos tipos repiten a mano los nombres y campos de los
// modelos nuevos de Prisma (EventoPartido, BloqueHorario, extensiones de Partido).
// Cuando existan en @prisma/client, se cambian por los generados.
import type { Rol, SituacionEdicion } from "@prisma/client";

export type { Rol, SituacionEdicion };

export const TIPOS_EVENTO = [
  "CREACION_CRUCE",
  "ASIGNACION_HORARIO",
  "MOVIMIENTO_CANCHA",
  "CARGA_RESULTADO",
  "CORRECCION_RESULTADO",
  "REAPERTURA_LLAVE",
  "INVALIDACION_CASCADA",
  "RESTAURACION_VERSION",
  "CAMBIO_FASE_EDICION",
  "EXCEPCION_CONFLICTO",
  "RETIRO_EQUIPO",
  "ALTA_JUGADOR_EXPRESS",
  "DESCARTE_BORRADOR",
] as const;
export type TipoEventoPartido = (typeof TIPOS_EVENTO)[number];

export type EstadoLlave = "BORRADOR" | "OFICIAL" | "ARCHIVADA";
export type FasePartido = "GRUPOS" | "ELIMINATORIA";
export type RondaEliminatoria = "CUARTOS" | "SEMIFINAL" | "TERCER_PUESTO" | "FINAL";
export type SlotSiguiente = "LOCAL" | "VISITANTE";

/** Json de Prisma tal como llega a la interfaz. */
export type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

/**
 * Un ticket del historial (EventoPartido). El id de la base es BigInt, que no
 * viaja a la interfaz: llega como texto. `usuario` es el nombre del usuarioId.
 */
export type EventoPartidoVista = {
  id: string;
  partidoId: number | null;
  edicionId: number;
  tipo: TipoEventoPartido;
  version: number;
  usuarioId: number;
  usuario: string;
  rol: Rol;
  motivo: string;
  payloadAnterior: Json | null;
  payloadNuevo: Json;
  creadoEn: Date;
};

export type BloqueHorario = {
  id: number;
  edicionId: number;
  sedeId: number;
  sedeNombre: string;
  jornada: number;
  fecha: Date;
  horaInicio: string; // "10:30"
  horaFin: string; // "14:00"
  partidosPorBloque: number;
  orden: number;
};

/** Un partido con los campos nuevos de la Fase 2. */
export type PartidoFase2 = {
  id: number;
  edicionId: number;
  categoriaId: number;
  grupo?: string;
  serieId?: string | null;
  ordenEnSerie?: number;
  fase: FasePartido;
  ronda: RondaEliminatoria | null;
  jornada: number;
  versionLlave: number;
  estadoLlave: EstadoLlave;
  esVigente: boolean;
  siguientePartidoId: number | null;
  slotSiguiente: SlotSiguiente | null;
  bloqueHorarioId: number | null;
  estadoConflicto?: "CONFLICTO_PENDIENTE" | "EXCEPCION_CONFIRMADA" | null;
  excepcionMotivo?: string | null;
  fecha: Date | null;
  hora: string | null;
  cancha: string | null;
  situacion: "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";
  /** Equipos; null mientras la ronda anterior no los define. */
  local: { id: number; nombre: string } | null;
  visitante: { id: number; nombre: string } | null;
  ganadorId: number | null;
  sets: { local: number; visitante: number }[];
  jugadoresLocalIds?: number[];
  jugadoresVisitanteIds?: number[];
};

export type VersionLlave = {
  version: number;
  estado: EstadoLlave;
  /** Verdadera para la versión que hoy es la vigente. */
  vigente: boolean;
  creadaEn: Date;
  autor?: string;
  motivo?: string;
};

export type TableroFase2 = {
  situacionEdicion: SituacionEdicion;
  categoria: { id: number; nombre: string };
  equipos: { id: number; nombre: string; grupo?: string }[];
  /** Todas las versiones y estados; la interfaz filtra por fase, estadoLlave y esVigente. */
  partidos: PartidoFase2[];
  versiones: VersionLlave[];
};

export type FiltroEventos = {
  edicionId?: number;
  categoriaId?: number;
  partidoId?: number;
  tipo?: TipoEventoPartido;
  usuarioId?: number;
  /** AAAA-MM-DD, hora de Venezuela. */
  desde?: string;
  hasta?: string;
  pagina?: number;
  porPagina?: number;
};

export type PaginaEventos = {
  items: EventoPartidoVista[];
  total: number;
  pagina: number;
  porPagina: number;
};
