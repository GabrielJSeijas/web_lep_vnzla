// Contratos de la Fase 2 que consume la interfaz. Las pantallas importan las
// acciones de "@/server/actions/fase2" y las consultas de "@/server/queries/fase2",
// nunca de los mocks.
//
// Reglas de todas las acciones (Requerimientos_Fase_2.pdf, secciones 3, 5 y 6):
//  - devuelven Resultado { ok, mensaje, errores };
//  - validan rol, fase de la edición, anti-choques y permisos en el servidor;
//  - cada mutación relevante escribe un ticket en EventoPartido (append-only).
//
// TODO(contrato Stefano): los parámetros, las consultas y las acciones marcadas
// «propuesta» no están definidos en el PDF. Son la propuesta de la interfaz.
import type { Resultado } from "@/lib/resultado";
import type {
  BloqueHorario, FiltroEventos, PaginaEventos, RondaEliminatoria, SituacionEdicion, TableroFase2,
} from "./tipos";

/**
 * Convención de conflicto de horario (propuesta): cuando asignarBloqueYCancha
 * choca, devuelve { ok: false, errores: { conflicto: "…" } }. La interfaz ofrece
 * entonces repetir la acción con `excepcion.motivo` (ticket EXCEPCION_CONFLICTO).
 */
export const CLAVE_CONFLICTO = "conflicto";

export type EntradaGenerarGrupos = { edicionId: number; categoriaId: number; jornadas: number };
export type EntradaCategoria = { edicionId: number; categoriaId: number };
/** Propuesta: mover un equipo dentro de un borrador antes de publicar (DEC-01, DEC-04). */
export type EntradaReasignarCruce = { partidoId: number; lado: "LOCAL" | "VISITANTE"; equipoId: number };
/** Propuesta: cancelar o archivar un borrador para volver a generarlo (RF-05). */
export type EntradaDescartarBorrador = EntradaCategoria & { fase: "GRUPOS" | "ELIMINATORIA"; motivo: string };
export type EntradaAsignarBloque = {
  partidoId: number;
  bloqueHorarioId: number;
  cancha: string;
  /** Solo para repetir la acción tras un conflicto. */
  excepcion?: { motivo: string };
};
/** Propuesta: alta y edición de bloques de la sede (RF-03). `id` vacío crea uno nuevo. */
export type EntradaGuardarBloque = Omit<BloqueHorario, "id" | "sedeNombre" | "fecha"> & { id?: number; fecha: string };
export type EntradaGuardarMarcador = {
  partidoId: number;
  sets: { local: number; visitante: number }[];
  /** Obligatorio al corregir un marcador ya cargado. */
  motivo?: string;
};
export type EntradaGenerarEliminatoria = EntradaCategoria & { ronda: RondaEliminatoria };
export type EntradaReabrirLlave = { partidoId: number; motivo: string };
export type EntradaRestaurarVersion = EntradaCategoria & { version: number; motivo: string };
export type EntradaCambiarFase = { edicionId: number; nueva: SituacionEdicion; motivo: string };

export type AccionesFase2 = {
  generarBorradorGrupos: (e: EntradaGenerarGrupos) => Promise<Resultado>;
  publicarGrupos: (e: EntradaCategoria) => Promise<Resultado>;
  reasignarCruceBorrador: (e: EntradaReasignarCruce) => Promise<Resultado>;
  descartarBorrador: (e: EntradaDescartarBorrador) => Promise<Resultado>;
  asignarBloqueYCancha: (e: EntradaAsignarBloque) => Promise<Resultado>;
  guardarBloqueHorario: (e: EntradaGuardarBloque) => Promise<Resultado>;
  guardarMarcador: (e: EntradaGuardarMarcador) => Promise<Resultado>;
  generarBorradorEliminatoria: (e: EntradaGenerarEliminatoria) => Promise<Resultado>;
  /** Propuesta: pasa la llave eliminatoria de BORRADOR a OFICIAL (RF-05). */
  publicarEliminatoria: (e: EntradaCategoria) => Promise<Resultado>;
  reabrirLlaveEliminatoria: (e: EntradaReabrirLlave) => Promise<Resultado>;
  restaurarVersionLlave: (e: EntradaRestaurarVersion) => Promise<Resultado>;
  cambiarFaseEdicion: (e: EntradaCambiarFase) => Promise<Resultado>;
};

export type ConsultasFase2 = {
  /** Historial: solo lectura, paginado y filtrable. */
  listarEventos: (f: FiltroEventos) => Promise<PaginaEventos>;
  /** Quiénes aparecen en el historial, para el filtro por usuario. */
  listarActores: (edicionId?: number) => Promise<{ id: number; usuario: string }[]>;
  getTableroFase2: (edicionId: number, categoriaId: number) => Promise<TableroFase2 | null>;
  listarBloques: (edicionId: number) => Promise<BloqueHorario[]>;
  /** Fase de cada edición (la de la base, ya con los cambios de la Fase 2). */
  situacionesEdicion: () => Promise<Record<number, SituacionEdicion>>;
};
