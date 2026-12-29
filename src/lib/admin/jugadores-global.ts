// Lógica pura para agrupar, ordenar y filtrar la base global de jugadores (S2).
// Regla de identidad segura: solo se agrupan registros entre ediciones cuando
// comparten la misma cédula normalizada. Sin cédula, cada registro se muestra aparte.

export interface RegistroJugadorGlobal {
  id: number;
  nombre: string;
  apellido: string | null;
  cedula: string | null;
  categoriaFederacion: string | null;
  categoriaLep: string | null;
  equipoId: number;
  equipoNombre: string;
  categoriaCodigo: string;
  edicionId: number;
  edicionLabel: string;
}

export interface GrupoJugadorGlobal {
  clave: string;
  nombreCompleto: string;
  cedula: string | null;
  categoriaFederacion: string | null;
  categoriaLep: string | null;
  jugadorIds: number[];
  participaciones: {
    jugadorId: number;
    equipoNombre: string;
    categoriaCodigo: string;
    edicionId: number;
    edicionLabel: string;
  }[];
}

export function normalizarCedulaClave(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const limpia = raw.replace(/[\s.-]/g, "").toUpperCase();
  return limpia.length >= 5 ? limpia : null;
}

export function agruparJugadoresGlobal(registros: RegistroJugadorGlobal[]): GrupoJugadorGlobal[] {
  const mapa = new Map<string, GrupoJugadorGlobal>();

  for (const r of registros) {
    const cedNorm = normalizarCedulaClave(r.cedula);
    // Sin cédula válida nunca fusionamos homónimos por nombre.
    const clave = cedNorm ? `ced:${cedNorm}` : `id:${r.id}`;
    const nombreCompleto = r.apellido ? `${r.nombre} ${r.apellido}` : r.nombre;

    const existente = mapa.get(clave);
    if (existente) {
      existente.jugadorIds.push(r.id);
      existente.participaciones.push({
        jugadorId: r.id,
        equipoNombre: r.equipoNombre,
        categoriaCodigo: r.categoriaCodigo,
        edicionId: r.edicionId,
        edicionLabel: r.edicionLabel,
      });
      if (!existente.categoriaLep && r.categoriaLep) existente.categoriaLep = r.categoriaLep;
      if (!existente.categoriaFederacion && r.categoriaFederacion) {
        existente.categoriaFederacion = r.categoriaFederacion;
      }
    } else {
      mapa.set(clave, {
        clave,
        nombreCompleto,
        cedula: r.cedula,
        categoriaFederacion: r.categoriaFederacion,
        categoriaLep: r.categoriaLep,
        jugadorIds: [r.id],
        participaciones: [
          {
            jugadorId: r.id,
            equipoNombre: r.equipoNombre,
            categoriaCodigo: r.categoriaCodigo,
            edicionId: r.edicionId,
            edicionLabel: r.edicionLabel,
          },
        ],
      });
    }
  }

  return [...mapa.values()].sort((a, b) =>
    a.nombreCompleto.localeCompare(b.nombreCompleto, "es", { sensitivity: "base" }),
  );
}

export function filtrarJugadoresGlobal(
  grupos: GrupoJugadorGlobal[],
  filtros: {
    texto?: string;
    categoriaLep?: string; // "", "SIN_ASIGNAR", o "PRIMERA".."SEPTIMA"
    edicionId?: number;
  },
): GrupoJugadorGlobal[] {
  const q = filtros.texto?.trim().toLowerCase() ?? "";
  return grupos.filter((g) => {
    if (filtros.categoriaLep === "SIN_ASIGNAR" && g.categoriaLep !== null) return false;
    if (
      filtros.categoriaLep &&
      filtros.categoriaLep !== "SIN_ASIGNAR" &&
      g.categoriaLep !== filtros.categoriaLep
    ) {
      return false;
    }
    if (
      filtros.edicionId &&
      !g.participaciones.some((p) => p.edicionId === filtros.edicionId)
    ) {
      return false;
    }
    if (!q) return true;
    return (
      g.nombreCompleto.toLowerCase().includes(q) ||
      (g.cedula ?? "").toLowerCase().includes(q) ||
      g.participaciones.some((p) => p.equipoNombre.toLowerCase().includes(q))
    );
  });
}
