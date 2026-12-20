/**
 * Cruces de una categoría: todos contra todos, repartidos en jornadas con el
 * método del círculo (cada equipo juega una vez por jornada; con número impar
 * descansa uno por jornada).
 * TODO(regla): confirmar con Andrea/Tony si la serie es todos contra todos,
 * a una vuelta, y cómo se arma la final. Es un supuesto de negocio.
 */
export type Cruce = { jornada: number; localId: number; visitanteId: number };
type Par = { localId: number; visitanteId: number };

const clavePar = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export function generarCruces(equipoIds: number[], existentes: Par[] = []): Cruce[] {
  const ids: (number | null)[] = [...new Set(equipoIds)].sort((a, b) => a - b);
  if (ids.length < 2) return [];
  if (ids.length % 2) ids.push(null); // descanso
  const n = ids.length;
  const yaExisten = new Set(existentes.map((e) => clavePar(e.localId, e.visitanteId)));
  const cruces: Cruce[] = [];
  let rueda = [...ids];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = rueda[i];
      const b = rueda[n - 1 - i];
      if (a === null || b === null) continue;
      if (yaExisten.has(clavePar(a, b))) continue;
      // Alterna local y visitante entre jornadas.
      const [localId, visitanteId] = (r + i) % 2 === 0 ? [a, b] : [b, a];
      cruces.push({ jornada: r + 1, localId, visitanteId });
    }
    // Rotación: el primero queda fijo.
    rueda = [rueda[0], rueda[n - 1], ...rueda.slice(1, n - 1)];
  }
  return cruces;
}

export type OpcionesCrucesHibrido = {
  existentes?: Par[];
  /** Generador pseudoaleatorio opcional [0, 1) para pruebas deterministas. */
  rng?: () => number;
};

function mezclar<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Genera una sola jornada con emparejamientos aleatorios intentando no repetir
 * ninguno de los pares de la jornada anterior (`paresPrevios`).
 */
function generarJornadaAleatoria(
  equipoIds: number[],
  jornada: number,
  paresPrevios: Set<string>,
  rng: () => number,
): Cruce[] {
  const MAX_INTENTOS = 40;
  let mejor: Cruce[] = [];
  let mejorRepeticiones = Infinity;

  for (let intento = 0; intento < MAX_INTENTOS; intento++) {
    const baraja = mezclar(equipoIds, rng);
    const cruces: Cruce[] = [];
    let repeticiones = 0;

    for (let i = 0; i + 1 < baraja.length; i += 2) {
      const a = baraja[i];
      const b = baraja[i + 1];
      if (paresPrevios.has(clavePar(a, b))) repeticiones++;
      const [localId, visitanteId] = (jornada + i) % 2 === 0 ? [a, b] : [b, a];
      cruces.push({ jornada, localId, visitanteId });
    }

    if (repeticiones === 0) return cruces;
    if (repeticiones < mejorRepeticiones) {
      mejorRepeticiones = repeticiones;
      mejor = cruces;
    }
  }

  return mejor;
}

/**
 * Algoritmo híbrido de fase de grupos (RF-02 / DEC-01):
 * - Si J == ronda completa (N-1 si N par, N si N impar): round-robin sin repetición.
 * - Si J < ronda completa: subconjunto equilibrado al azar de jornadas round-robin.
 * - Si J > ronda completa: round-robin completo + relleno aleatorio sin repetir rivales
 *   en jornadas consecutivas.
 */
export function generarCrucesHibrido(
  equipoIds: number[],
  jornadas: number,
  opciones: OpcionesCrucesHibrido = {},
): Cruce[] {
  const idsUnicos = [...new Set(equipoIds)].sort((a, b) => a - b);
  if (idsUnicos.length < 2 || jornadas <= 0) return [];

  const rng = opciones.rng ?? Math.random;
  const existentes = opciones.existentes ?? [];
  const totalRondasRR = idsUnicos.length % 2 === 0 ? idsUnicos.length - 1 : idsUnicos.length;

  // Generar el round-robin base agrupado por jornada.
  const base = generarCruces(idsUnicos, existentes);
  const porJornada = new Map<number, Cruce[]>();
  for (const c of base) {
    const lista = porJornada.get(c.jornada) ?? [];
    lista.push(c);
    porJornada.set(c.jornada, lista);
  }

  // Caso 1: J <= totalRondasRR -> subconjunto equilibrado al azar (o completo si ==)
  if (jornadas <= totalRondasRR) {
    const rondasDisponibles = [...porJornada.keys()];
    const seleccionadas =
      jornadas === totalRondasRR
        ? rondasDisponibles.sort((a, b) => a - b)
        : mezclar(rondasDisponibles, rng).slice(0, jornadas).sort((a, b) => a - b);

    const resultado: Cruce[] = [];
    seleccionadas.forEach((rondaOriginal, idx) => {
      const nuevaJornada = idx + 1;
      for (const c of porJornada.get(rondaOriginal) ?? []) {
        resultado.push({ ...c, jornada: nuevaJornada });
      }
    });
    return resultado;
  }

  // Caso 2: J > totalRondasRR -> round-robin completo + relleno aleatorio sin repetir
  // enfrentamientos en jornadas consecutivas.
  const resultado: Cruce[] = [...base];
  let ultimaJornada = totalRondasRR;
  let paresPrevios = new Set(
    (porJornada.get(ultimaJornada) ?? []).map((c) => clavePar(c.localId, c.visitanteId)),
  );

  for (let j = totalRondasRR + 1; j <= jornadas; j++) {
    const extras = generarJornadaAleatoria(idsUnicos, j, paresPrevios, rng);
    resultado.push(...extras);
    paresPrevios = new Set(extras.map((c) => clavePar(c.localId, c.visitanteId)));
    ultimaJornada = j;
  }

  return resultado;
}

export type DueloSerieGenerado = Cruce & {
  grupo: string;
  serieId: string;
  ordenEnSerie: number;
};

/** Identificador estable de serie de 3 duelos (D1, D2, D3). */
export function construirSerieId(params: {
  fase?: "GRUPOS" | "ELIMINATORIA";
  edicionId: number;
  categoriaId: number;
  etiqueta: string;
  jornada: number;
  localId: number;
  visitanteId: number;
  version?: number;
}): string {
  const prefijo = params.fase === "ELIMINATORIA" ? "e" : "g";
  const ver = params.version && params.version > 1 ? `:v${params.version}` : "";
  const etq = params.etiqueta.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "A";
  return `${prefijo}:${params.edicionId}:${params.categoriaId}:${etq}:j${params.jornada}:${params.localId}-${params.visitanteId}${ver}`;
}

/** Expande cada cruce a una serie completa de 3 duelos (D1, D2, D3) con el mismo `serieId`. */
export function expandirCrucesASeries(
  cruces: Cruce[],
  meta: { edicionId: number; categoriaId: number; grupo?: string; duelosPorSerie?: number },
): DueloSerieGenerado[] {
  const grupo = (meta.grupo?.trim().toUpperCase() || "A");
  const totalDuelos = Math.max(1, meta.duelosPorSerie ?? 3);
  const out: DueloSerieGenerado[] = [];
  for (const c of cruces) {
    const serieId = construirSerieId({
      fase: "GRUPOS",
      edicionId: meta.edicionId,
      categoriaId: meta.categoriaId,
      etiqueta: grupo,
      jornada: c.jornada,
      localId: c.localId,
      visitanteId: c.visitanteId,
    });
    for (let orden = 1; orden <= totalDuelos; orden++) {
      out.push({
        ...c,
        grupo,
        serieId,
        ordenEnSerie: orden,
      });
    }
  }
  return out;
}
