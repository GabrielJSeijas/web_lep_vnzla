// Lógica pura para ordenar y filtrar la nómina de jugadores de una edición (S2).
// No fusiona jugadores entre categorías ni equipos: si una persona juega en 2
// categorías tiene 2 registros independientes, editables por separado.
import type { JugadorEquipoVista } from "@/server/adapters/panel/tipos";

export interface EquipoConJugadoresParaVista {
  id: number;
  nombre: string;
  logoUrl: string | null;
  categoriaId: number;
  codigoCategoria: string;
  categoria: string;
  situacion: string;
  jugadores: JugadorEquipoVista[];
}

export interface JugadorParadaVista extends JugadorEquipoVista {
  nombreCompleto: string;
  equipoId: number;
  equipoNombre: string;
  categoriaId: number;
  codigoCategoria: string;
  categoriaNombre: string;
}

export function ordenarEquiposPorNombre<T extends { nombre: string }>(equipos: T[]): T[] {
  return [...equipos].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
  );
}

export function filtrarEquiposPorCategoria<T extends { nombre: string; categoriaId: number }>(
  equipos: T[],
  categoriaId: number | null,
): T[] {
  const filtrados =
    categoriaId !== null ? equipos.filter((e) => e.categoriaId === categoriaId) : equipos;
  return ordenarEquiposPorNombre(filtrados);
}

export function aplanarJugadoresDeEquipos(
  equipos: EquipoConJugadoresParaVista[],
): JugadorParadaVista[] {
  const filas: JugadorParadaVista[] = [];
  for (const eq of equipos) {
    for (const j of eq.jugadores) {
      filas.push({
        ...j,
        nombreCompleto: j.apellido ? `${j.nombre} ${j.apellido}` : j.nombre,
        equipoId: eq.id,
        equipoNombre: eq.nombre,
        categoriaId: eq.categoriaId,
        codigoCategoria: eq.codigoCategoria,
        categoriaNombre: eq.categoria,
      });
    }
  }
  return filas.sort((a, b) => {
    const cmp = a.nombreCompleto.localeCompare(b.nombreCompleto, "es", {
      sensitivity: "base",
    });
    return cmp !== 0 ? cmp : a.id - b.id;
  });
}

export function filtrarJugadoresParada(
  jugadores: JugadorParadaVista[],
  filtros: {
    texto?: string;
    categoriaId?: number | null;
    equipoId?: number | null;
    categoriaLep?: string; // "", "SIN_ASIGNAR", o "PRIMERA".."SEPTIMA"
  },
): JugadorParadaVista[] {
  const q = filtros.texto?.trim().toLowerCase() ?? "";
  return jugadores.filter((j) => {
    if (filtros.categoriaId !== undefined && filtros.categoriaId !== null && j.categoriaId !== filtros.categoriaId) {
      return false;
    }
    if (filtros.equipoId !== undefined && filtros.equipoId !== null && j.equipoId !== filtros.equipoId) {
      return false;
    }
    if (filtros.categoriaLep === "SIN_ASIGNAR" && j.categoriaLep !== null && j.categoriaLep !== undefined) {
      return false;
    }
    if (
      filtros.categoriaLep &&
      filtros.categoriaLep !== "SIN_ASIGNAR" &&
      j.categoriaLep !== filtros.categoriaLep
    ) {
      return false;
    }
    if (!q) return true;
    return (
      j.nombreCompleto.toLowerCase().includes(q) ||
      (j.cedula ?? "").toLowerCase().includes(q) ||
      j.equipoNombre.toLowerCase().includes(q)
    );
  });
}
