// Motor puro para validar grupos pares (regla Caracas) y manejar reglas por
// posición/resultado en los enfrentamientos del torneo (ej: "1.º Grupo A",
// "2.º Grupo B", "Ganador Semi 1", "Perdedor Semi 2").

export type ReglaPosicion =
  | { tipo: "POS"; grupo: string; posicion: number }
  | { tipo: "GANADOR"; clave: string }
  | { tipo: "PERDEDOR"; clave: string };

export interface ResumenGrupo {
  categoriaId: number;
  categoriaNombre: string;
  grupo: string;
  cantidadEquipos: number;
}

export interface ResultadoValidacionGrupos {
  ok: boolean;
  errores: string[];
}

export interface ContextoResolucionReglas {
  /** Lista de equipoIds ordenados por tabla oficial (índice 0 = 1.º puesto) por grupo. */
  posicionesPorGrupo: Record<string, number[]>;
  /** Grupos que ya completaron sus partidos previos (no quedan PROGRAMADO). */
  gruposCompletos: Set<string>;
  /** Resultados resueltos por clave de cruce/ronda (ej. "SEMI1", "SEMI2", "P-42"). */
  resultadosPorClave?: Record<string, { ganadorId: number; perdedorId: number }>;
}

const REGEX_POS = /^POS:([A-Z0-9_-]+):(\d+)$/;
const REGEX_RESULTADO = /^(GANADOR|PERDEDOR):([A-Z0-9_-]+)$/;

export function parsearReglaPosicion(raw: string | null | undefined): ReglaPosicion | null {
  if (!raw) return null;
  const limpio = raw.trim().toUpperCase();
  if (!limpio) return null;

  const matchPos = REGEX_POS.exec(limpio);
  if (matchPos) {
    const grupo = matchPos[1]!;
    const posicion = Number(matchPos[2]);
    if (!Number.isInteger(posicion) || posicion < 1) return null;
    return { tipo: "POS", grupo, posicion };
  }

  const matchRes = REGEX_RESULTADO.exec(limpio);
  if (matchRes) {
    const tipo = matchRes[1] as "GANADOR" | "PERDEDOR";
    const clave = matchRes[2]!;
    return { tipo, clave };
  }

  return null;
}

export function formatearReglaPosicion(regla: ReglaPosicion): string {
  if (regla.tipo === "POS") {
    return `POS:${regla.grupo.trim().toUpperCase()}:${regla.posicion}`;
  }
  return `${regla.tipo}:${regla.clave.trim().toUpperCase()}`;
}

export function etiquetaClaveCruce(clave: string): string {
  const c = clave.trim().toUpperCase();
  const semi = /^SEMI(\d+)$/.exec(c);
  if (semi) return `Semi ${semi[1]}`;
  if (c === "TERCER_PUESTO" || c === "3RO") return "3.º y 4.º";
  if (c === "FINAL") return "Final";
  return clave.trim();
}

export function etiquetaReglaPosicion(
  rawORegla: string | ReglaPosicion | null | undefined,
  opciones: { multiplesGrupos?: boolean; nombreGrupo?: (grupo: string) => string } = {},
): string {
  const regla =
    typeof rawORegla === "string" || rawORegla == null
      ? parsearReglaPosicion(rawORegla)
      : rawORegla;
  if (!regla) return "Por definir";

  if (regla.tipo === "POS") {
    const nombre = opciones.nombreGrupo ? opciones.nombreGrupo(regla.grupo) : regla.grupo;
    if (opciones.multiplesGrupos === false) return `${regla.posicion}.º`;
    return `${regla.posicion}.º Grupo ${nombre}`;
  }

  const prefijo = regla.tipo === "GANADOR" ? "Ganador" : "Perdedor";
  return `${prefijo} ${etiquetaClaveCruce(regla.clave)}`;
}

/**
 * Regla confirmada para Caracas: los grupos siempre son pares (4, 6, 8, ...)
 * y no pueden quedar vacíos antes de publicar el armado del torneo.
 */
export function validarGruposPares(grupos: ResumenGrupo[]): ResultadoValidacionGrupos {
  const errores: string[] = [];
  for (const g of grupos) {
    if (g.cantidadEquipos <= 0) {
      errores.push(`El grupo ${g.grupo} de ${g.categoriaNombre} está vacío.`);
    } else if (g.cantidadEquipos % 2 !== 0) {
      errores.push(
        `El grupo ${g.grupo} de ${g.categoriaNombre} tiene ${g.cantidadEquipos} equipos (impar). Agrega o quita un equipo antes de publicar.`,
      );
    }
  }
  return { ok: errores.length === 0, errores };
}

export function resolverReglaPosicion(
  rawORegla: string | ReglaPosicion | null | undefined,
  contexto: ContextoResolucionReglas,
): number | null {
  const regla =
    typeof rawORegla === "string" || rawORegla == null
      ? parsearReglaPosicion(rawORegla)
      : rawORegla;
  if (!regla) return null;

  if (regla.tipo === "POS") {
    if (!contexto.gruposCompletos.has(regla.grupo)) return null;
    const ordenados = contexto.posicionesPorGrupo[regla.grupo];
    if (!ordenados || ordenados.length < regla.posicion) return null;
    return ordenados[regla.posicion - 1] ?? null;
  }

  const res = contexto.resultadosPorClave?.[regla.clave];
  if (!res) return null;
  return regla.tipo === "GANADOR" ? res.ganadorId : res.perdedorId;
}

/**
 * Genera el nombre visible de un grupo ("A" → "1", "B" → "2" cuando se usa
 * numeración, o conserva letras si se desea en pantallas internas).
 */
export function etiquetaGrupo(grupo: string): string {
  const g = grupo.trim().toUpperCase();
  if (g === "A") return "Grupo A";
  if (g === "B") return "Grupo B";
  return `Grupo ${g}`;
}
