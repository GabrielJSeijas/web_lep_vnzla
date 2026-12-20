import "server-only";
import { modoFase2 } from "../../fase2/implementacion";
import type { EstadoJugador } from "./tipos";

/**
 * Datos de prueba en memoria para lo que el backend aún no guarda
 * (estado de jugador, mínimo de jugadores). Solo existe con FASE2_MOCKS=1 y
 * fuera de producción: `modoFase2()` falla a propósito si se intenta en producción.
 * Nada de esto toca la base de datos.
 */
export type JugadorPrueba = {
  id: number;
  equipoId: number;
  nombre: string;
  cedula: string;
  posicion: string | null;
  categoria: string | null;
  estado: EstadoJugador;
  notaRechazo: string | null;
  alertas: string[];
};

type Almacen = {
  minJugadores: number;
  /** Jugadores de prueba: pendientes agregados desde el portal del equipo. */
  extras: JugadorPrueba[];
  /** Cambios de estado sobre jugadores reales de la base (id → estado y nota). */
  sobreReales: Map<number, { estado: EstadoJugador; notaRechazo: string | null }>;
  siguienteId: number;
  sembrados: Set<number>;
};

const g = globalThis as unknown as { __panelPrueba?: Almacen };

export const hayPruebas = () => modoFase2() === "mock";

export function almacenPrueba(): Almacen {
  g.__panelPrueba ??= { minJugadores: 0, extras: [], sobreReales: new Map(), siguienteId: -1, sembrados: new Set() };
  return g.__panelPrueba;
}

/** Siembra dos jugadores pendientes de ejemplo en el primer equipo aprobado de cada edición (una sola vez). */
export function sembrarPendientes(edicionId: number, equipo: { id: number; categoria: string } | undefined) {
  const a = almacenPrueba();
  if (!equipo || a.sembrados.has(edicionId)) return;
  a.sembrados.add(edicionId);
  const nuevo = (nombre: string, cedula: string, posicion: string, alertas: string[]): JugadorPrueba => ({
    id: a.siguienteId--, equipoId: equipo.id, nombre, cedula, posicion, categoria: equipo.categoria, estado: "PENDIENTE", notaRechazo: null, alertas,
  });
  a.extras.push(
    nuevo("Carlos Prueba", "V90000001", "DRIVE", []),
    nuevo("Luisa Ejemplo", "V90000002", "REVES", ["Ya está inscrito en otro equipo de esta parada"]),
  );
}
