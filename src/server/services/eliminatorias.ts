import "server-only";
import type { RondaEliminatoria, SituacionPartido } from "@prisma/client";
import { db } from "../db";
import { construirSerieId } from "./cruces";
import { registrarEventoPartido } from "./eventos";
import type { ActorEvento } from "./grupos";

export type ResumenSerieEliminatoria = {
  victoriasLocal: number;
  victoriasVisitante: number;
  ganadorId: number | null;
  resuelta: boolean;
  d3Opcional: boolean;
};

/**
 * Regla de eliminatorias LEP (5D): toda llave es una serie de 3 duelos (`D1`, `D2`, `D3`),
 * ignorando `partidosFinal`. Avanza el primero en ganar 2 de 3 (`2–0` vuelve `D3` opcional).
 */
export function resumirSerieEliminatoria(
  duelos: { situacion: SituacionPartido; ganadorId: number | null }[],
  localId: number,
  visitanteId: number,
): ResumenSerieEliminatoria {
  let victoriasLocal = 0;
  let victoriasVisitante = 0;
  for (const d of duelos) {
    if (d.situacion !== "JUGADO" && d.situacion !== "WO") continue;
    if (d.ganadorId === localId) victoriasLocal++;
    else if (d.ganadorId === visitanteId) victoriasVisitante++;
  }
  const ganadorId =
    victoriasLocal >= 2 ? localId : victoriasVisitante >= 2 ? visitanteId : null;
  return {
    victoriasLocal,
    victoriasVisitante,
    ganadorId,
    resuelta: ganadorId !== null,
    d3Opcional: ganadorId !== null,
  };
}

export type LlaveSugerida = {
  orden: number;
  localId: number;
  visitanteId: number;
};

const EQUIPOS_POR_RONDA: Record<RondaEliminatoria, number> = {
  FINAL: 2,
  TERCER_PUESTO: 2,
  SEMIFINAL: 4,
  CUARTOS: 8,
};

/**
 * Sugiere los cruces de una ronda eliminatoria a partir del ranking vigente
 * (ej. SEMIFINAL: 1º vs 4º, 2º vs 3º; CUARTOS: 1º vs 8º, 4º vs 5º, 2º vs 7º, 3º vs 6º).
 */
export function sugerirLlavesPorRanking(
  rankingEquipoIds: number[],
  ronda: RondaEliminatoria,
): { ok: true; llaves: LlaveSugerida[] } | { ok: false; error: string } {
  const unicos = [...new Set(rankingEquipoIds)];
  const requeridos = EQUIPOS_POR_RONDA[ronda];
  if (unicos.length < requeridos) {
    return {
      ok: false,
      error: `Para generar ${ronda} se necesitan al menos ${requeridos} equipos en el ranking (hay ${unicos.length}).`,
    };
  }

  const r = unicos.slice(0, requeridos);
  if (ronda === "FINAL") {
    return { ok: true, llaves: [{ orden: 1, localId: r[0], visitanteId: r[1] }] };
  }
  if (ronda === "SEMIFINAL") {
    return {
      ok: true,
      llaves: [
        { orden: 1, localId: r[0], visitanteId: r[3] },
        { orden: 2, localId: r[1], visitanteId: r[2] },
      ],
    };
  }
  // CUARTOS
  return {
    ok: true,
    llaves: [
      { orden: 1, localId: r[0], visitanteId: r[7] },
      { orden: 2, localId: r[3], visitanteId: r[4] },
      { orden: 3, localId: r[1], visitanteId: r[6] },
      { orden: 4, localId: r[2], visitanteId: r[5] },
    ],
  };
}

/**
 * Sugiere llaves de eliminatoria respetando grupos:
 * - 1 grupo → ranking general (`sugerirLlavesPorRanking`).
 * - 2+ grupos → cruces cruzados `A/B` (ej. SEMIFINAL: 1º A vs 2º B, 1º B vs 2º A).
 */
export function sugerirLlavesPorGrupos(
  equiposPorGrupo: { grupo: string; equipoIds: number[] }[],
  ronda: RondaEliminatoria,
): { ok: true; llaves: LlaveSugerida[] } | { ok: false; error: string } {
  const ordenados = [...equiposPorGrupo]
    .filter((g) => g.equipoIds.length > 0)
    .sort((a, b) => a.grupo.localeCompare(b.grupo, "es"));

  if (ordenados.length <= 1) {
    return sugerirLlavesPorRanking(ordenados[0]?.equipoIds ?? [], ronda);
  }

  const a = ordenados[0].equipoIds;
  const b = ordenados[1].equipoIds;

  if (ronda === "FINAL") {
    if (a.length < 1 || b.length < 1) {
      return sugerirLlavesPorRanking(ordenados.flatMap((g) => g.equipoIds), ronda);
    }
    return { ok: true, llaves: [{ orden: 1, localId: a[0], visitanteId: b[0] }] };
  }

  if (ronda === "SEMIFINAL") {
    if (ordenados.length >= 4 && ordenados.every((g) => g.equipoIds.length >= 1)) {
      return {
        ok: true,
        llaves: [
          { orden: 1, localId: ordenados[0].equipoIds[0], visitanteId: ordenados[3].equipoIds[0] },
          { orden: 2, localId: ordenados[1].equipoIds[0], visitanteId: ordenados[2].equipoIds[0] },
        ],
      };
    }
    if (ordenados.length === 2 && a.length >= 2 && b.length >= 2) {
      return {
        ok: true,
        llaves: [
          { orden: 1, localId: a[0], visitanteId: b[1] },
          { orden: 2, localId: b[0], visitanteId: a[1] },
        ],
      };
    }
    return sugerirLlavesPorRanking(ordenados.flatMap((g) => g.equipoIds), ronda);
  }

  // CUARTOS
  if (ordenados.length >= 4 && ordenados.slice(0, 4).every((g) => g.equipoIds.length >= 2)) {
    const [gA, gB, gC, gD] = ordenados.slice(0, 4).map((g) => g.equipoIds);
    return {
      ok: true,
      llaves: [
        { orden: 1, localId: gA[0], visitanteId: gD[1] },
        { orden: 2, localId: gC[0], visitanteId: gB[1] },
        { orden: 3, localId: gB[0], visitanteId: gC[1] },
        { orden: 4, localId: gD[0], visitanteId: gA[1] },
      ],
    };
  }
  if (ordenados.length === 2 && a.length >= 4 && b.length >= 4) {
    return {
      ok: true,
      llaves: [
        { orden: 1, localId: a[0], visitanteId: b[3] },
        { orden: 2, localId: b[1], visitanteId: a[2] },
        { orden: 3, localId: b[0], visitanteId: a[3] },
        { orden: 4, localId: a[1], visitanteId: b[2] },
      ],
    };
  }
  return sugerirLlavesPorRanking(ordenados.flatMap((g) => g.equipoIds), ronda);
}

/** Valida que ningún equipo esté duplicado ni se enfrente a sí mismo en la misma ronda. */
export function validarEquiposSinDuplicados(
  llaves: { localId: number; visitanteId: number }[],
): { ok: true } | { ok: false; error: string } {
  const vistos = new Set<number>();
  for (const l of llaves) {
    if (l.localId === l.visitanteId) {
      return { ok: false, error: `Un equipo no puede enfrentarse a sí mismo (equipo #${l.localId}).` };
    }
    if (vistos.has(l.localId)) {
      return { ok: false, error: `El equipo #${l.localId} está duplicado en esta ronda.` };
    }
    if (vistos.has(l.visitanteId)) {
      return { ok: false, error: `El equipo #${l.visitanteId} está duplicado en esta ronda.` };
    }
    vistos.add(l.localId);
    vistos.add(l.visitanteId);
  }
  return { ok: true };
}

/**
 * Abre manualmente un borrador de eliminatoria (`BORRADOR`) por categoría (RF-05 / RF-06).
 * Siempre crea series completas de 3 duelos (`D1`, `D2`, `D3`, mismo `serieId`, ignorando `partidosFinal`).
 * Avanza al ganar 2 de 3 (`2–0`, `D3` opcional).
 */
export async function generarBorradorEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
  rankingEquipoIds: number[];
  equiposPorGrupo?: { grupo: string; equipoIds: number[] }[];
  llavesPersonalizadas?: { localId: number; visitanteId: number }[];
  duelosPorSerie?: number;
  jornada?: number;
}) {
  const llaves = params.llavesPersonalizadas
    ? { ok: true as const, llaves: params.llavesPersonalizadas.map((l, i) => ({ orden: i + 1, ...l })) }
    : params.equiposPorGrupo && params.equiposPorGrupo.length > 0
      ? sugerirLlavesPorGrupos(params.equiposPorGrupo, params.ronda)
      : sugerirLlavesPorRanking(params.rankingEquipoIds, params.ronda);

  if (!llaves.ok) return llaves;

  const validacion = validarEquiposSinDuplicados(llaves.llaves);
  if (!validacion.ok) return validacion;

  const totalDuelos = Math.max(1, params.duelosPorSerie ?? 3);
  const jornada = params.jornada ?? 1;

  const creados = await db.$transaction(async (tx) => {
    const out = [];
    for (const l of llaves.llaves) {
      const serieId = construirSerieId({
        fase: "ELIMINATORIA",
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        etiqueta: `${params.ronda}-${l.orden}`,
        jornada,
        localId: l.localId,
        visitanteId: l.visitanteId,
      });

      for (let ordenEnSerie = 1; ordenEnSerie <= totalDuelos; ordenEnSerie++) {
        const p = await tx.partido.create({
          data: {
            edicionId: params.edicionId,
            categoriaId: params.categoriaId,
            grupo: "A",
            serieId,
            ordenEnSerie,
            jornada,
            localId: l.localId,
            visitanteId: l.visitanteId,
            fase: "ELIMINATORIA",
            ronda: params.ronda,
            esFinal: params.ronda === "FINAL",
            estadoLlave: "BORRADOR",
            esVigente: true,
            versionLlave: 1,
          },
        });
        out.push(p);
      }
    }
    return out;
  });

  return { ok: true as const, partidos: creados };
}

/**
 * Publica de forma transaccional todos los borradores vigentes de eliminatoria
 * de una categoría, validando que no existan equipos duplicados ni auto-enfrentamientos.
 */
export async function publicarEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  actor: ActorEvento;
  motivo?: string;
}) {
  return db.$transaction(async (tx) => {
    const borradores = await tx.partido.findMany({
      where: {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        fase: "ELIMINATORIA",
        estadoLlave: "BORRADOR",
        esVigente: true,
      },
      orderBy: [{ ronda: "asc" }, { ordenEnSerie: "asc" }, { id: "asc" }],
      select: {
        id: true,
        serieId: true,
        ronda: true,
        localId: true,
        visitanteId: true,
        versionLlave: true,
      },
    });

    if (borradores.length === 0) {
      return { ok: false as const, error: "No hay borradores de eliminatoria para publicar." };
    }

    // Validar unicidad de equipos por ronda tomando una entrada por serie.
    const porRonda = new Map<string, Map<string, { localId: number; visitanteId: number }>>();
    for (const b of borradores) {
      const claveRonda = b.ronda ?? "SIN_RONDA";
      const claveSerie = b.serieId ?? `p:${b.id}`;
      const mapa = porRonda.get(claveRonda) ?? new Map();
      if (!mapa.has(claveSerie)) {
        mapa.set(claveSerie, { localId: b.localId, visitanteId: b.visitanteId });
      }
      porRonda.set(claveRonda, mapa);
    }
    for (const [, llavesMap] of porRonda.entries()) {
      const validacion = validarEquiposSinDuplicados([...llavesMap.values()]);
      if (!validacion.ok) return validacion;
    }

    await tx.partido.updateMany({
      where: { id: { in: borradores.map((b) => b.id) } },
      data: { estadoLlave: "OFICIAL" },
    });

    const vistas = new Set<string>();
    for (const b of borradores) {
      const claveSerie = b.serieId ?? `p:${b.id}`;
      if (vistas.has(claveSerie)) continue;
      vistas.add(claveSerie);
      await registrarEventoPartido(tx, {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        partidoId: b.id,
        tipo: "CREACION_CRUCE",
        version: b.versionLlave,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo: params.motivo?.trim() || `Publicación oficial de eliminatoria (${b.ronda ?? ""})`.trim(),
        valorAnterior: { estadoLlave: "BORRADOR" },
        valorNuevo: {
          estadoLlave: "OFICIAL",
          ronda: b.ronda,
          serieId: b.serieId,
          localId: b.localId,
          visitanteId: b.visitanteId,
        },
      });
    }

    return { ok: true as const, publicados: borradores.length };
  });
}

/**
 * Cancela/archiva todos los borradores vigentes de una ronda eliminatoria sin borrarlos.
 * Si se provee `actor`, emite el ticket `DESCARTE_BORRADOR`.
 */
export async function archivarBorradorEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
  actor?: ActorEvento;
  motivo?: string;
}) {
  return db.$transaction(async (tx) => {
    const res = await tx.partido.updateMany({
      where: {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        fase: "ELIMINATORIA",
        ronda: params.ronda,
        estadoLlave: "BORRADOR",
        esVigente: true,
      },
      data: {
        estadoLlave: "ARCHIVADA",
        esVigente: false,
      },
    });
    if (res.count > 0 && params.actor) {
      await registrarEventoPartido(tx, {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        partidoId: null,
        tipo: "DESCARTE_BORRADOR",
        version: 1,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo: params.motivo?.trim() || `Borrador de ${params.ronda} descartado`,
        valorAnterior: { estadoLlave: "BORRADOR" },
        valorNuevo: { fase: "ELIMINATORIA", ronda: params.ronda, archivados: res.count },
      });
    }
    return { ok: true as const, archivados: res.count };
  });
}

// ───────────────────── RF-07 · DAG, versionado y reapertura ─────────────────────

export type DecisionEdicionDAG =
  | { accion: "PERMITIR_DIRECTO" }
  | { accion: "EXIGIR_REAPERTURA"; razon: string };

/**
 * Regla pura del DAG de eliminatorias (RF-07 / DEC-05):
 * - Si cambia el marcador sin alterar el ganador: se permite directo.
 * - Si cambia el ganador y el partido hijo ya tiene resultado (JUGADO/WO): exigir reapertura explícita.
 */
export function evaluarEdicionResultadoDAG(params: {
  ganadorAnteriorId: number | null;
  ganadorNuevoId: number | null;
  hijo?: { situacion: SituacionPartido } | null;
}): DecisionEdicionDAG {
  if (params.ganadorAnteriorId === params.ganadorNuevoId) {
    return { accion: "PERMITIR_DIRECTO" };
  }
  if (!params.hijo) {
    return { accion: "PERMITIR_DIRECTO" };
  }
  if (params.hijo.situacion === "JUGADO" || params.hijo.situacion === "WO") {
    return {
      accion: "EXIGIR_REAPERTURA",
      razon:
        "Cambiar el ganador afecta un partido descendiente ya disputado. Debes usar reabrirLlaveEliminatoria() con motivo obligatorio.",
    };
  }
  return { accion: "PERMITIR_DIRECTO" };
}

/**
 * Reapertura en cascada con versionado append-only (RF-07 / DEC-05 / DEC-06):
 * 1. Archiva el partido y todos sus descendientes vigentes (`ARCHIVADA`, `esVigente = false`).
 * 2. Crea la nueva versión limpia (`versionLlave + 1`) preservando la estructura del DAG.
 * 3. Emite tickets `REAPERTURA_LLAVE` e `INVALIDACION_CASCADA` en una sola transacción.
 */
export async function reabrirLlaveEliminatoria(params: {
  partidoId: number;
  actor: ActorEvento;
  motivo: string;
}) {
  const motivo = params.motivo.trim();
  if (!motivo) {
    return { ok: false as const, error: "El motivo es obligatorio para reabrir una llave eliminatoria." };
  }

  return db.$transaction(async (tx) => {
    const raiz = await tx.partido.findUnique({ where: { id: params.partidoId } });
    if (!raiz || !raiz.esVigente) {
      return { ok: false as const, error: "El partido no existe o ya fue archivado." };
    }

    // Recorrer descendientes en el DAG agrupando todos los duelos por `serieId`.
    const cadenaNodos: (typeof raiz)[] = [];
    let nodoActual: typeof raiz | null = raiz;
    while (nodoActual && nodoActual.esVigente) {
      cadenaNodos.push(nodoActual);
      if (nodoActual.siguientePartidoId === null) break;
      const hijo: typeof raiz | null = await tx.partido.findUnique({ where: { id: nodoActual.siguientePartidoId } });
      if (!hijo || !hijo.esVigente) break;
      nodoActual = hijo;
    }

    const nuevaVersion = raiz.versionLlave + 1;
    const seriesOrdenadas: { duelos: (typeof raiz)[] }[] = [];
    const todosIdsAArchivar: number[] = [];

    for (const nodo of cadenaNodos) {
      const duelos = nodo.serieId
        ? await tx.partido.findMany({
            where: {
              edicionId: nodo.edicionId,
              categoriaId: nodo.categoriaId,
              serieId: nodo.serieId,
              esVigente: true,
            },
            orderBy: [{ ordenEnSerie: "asc" }, { id: "asc" }],
          })
        : [nodo];
      seriesOrdenadas.push({ duelos });
      for (const d of duelos) todosIdsAArchivar.push(d.id);
    }

    // Archivar todos los duelos de la cadena vigente
    await tx.partido.updateMany({
      where: { id: { in: todosIdsAArchivar } },
      data: { estadoLlave: "ARCHIVADA", esVigente: false },
    });

    // Crear nueva versión limpia de atrás hacia adelante para enlazar `siguientePartidoId`
    const nuevoD1PorOriginalId = new Map<number, number>();
    const creados = [];

    for (let i = seriesOrdenadas.length - 1; i >= 0; i--) {
      const { duelos } = seriesOrdenadas[i];
      const ref = duelos[0];
      const nuevoSiguienteId =
        ref.siguientePartidoId !== null
          ? (nuevoD1PorOriginalId.get(ref.siguientePartidoId) ?? null)
          : null;
      const nuevoSerieId = ref.serieId
        ? construirSerieId({
            fase: "ELIMINATORIA",
            edicionId: ref.edicionId,
            categoriaId: ref.categoriaId,
            etiqueta: ref.ronda ?? "LLAVE",
            jornada: ref.jornada,
            localId: ref.localId ?? 0,
            visitanteId: ref.visitanteId ?? 0,
            version: nuevaVersion,
          })
        : null;

      const nuevosDuelos = [];
      for (const orig of duelos) {
        const nuevo = await tx.partido.create({
          data: {
            edicionId: orig.edicionId,
            categoriaId: orig.categoriaId,
            grupo: orig.grupo,
            serieId: nuevoSerieId,
            ordenEnSerie: orig.ordenEnSerie,
            jornada: orig.jornada,
            localId: orig.localId,
            visitanteId: orig.visitanteId,
            esFinal: orig.esFinal,
            fase: orig.fase,
            ronda: orig.ronda,
            versionLlave: nuevaVersion,
            estadoLlave: "BORRADOR",
            esVigente: true,
            siguientePartidoId: nuevoSiguienteId,
            slotSiguiente: orig.slotSiguiente,
            situacion: "PROGRAMADO",
            ganadorId: null,
          },
        });
        nuevosDuelos.push(nuevo);
        nuevoD1PorOriginalId.set(orig.id, nuevosDuelos[0].id);
      }
      creados.unshift(...nuevosDuelos);

      await registrarEventoPartido(tx, {
        edicionId: ref.edicionId,
        categoriaId: ref.categoriaId,
        partidoId: ref.id,
        tipo: i === 0 ? "REAPERTURA_LLAVE" : "INVALIDACION_CASCADA",
        version: ref.versionLlave,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo,
        valorAnterior: { estadoLlave: ref.estadoLlave, esVigente: true, ganadorId: ref.ganadorId, serieId: ref.serieId },
        valorNuevo: {
          estadoLlave: "ARCHIVADA",
          esVigente: false,
          reemplazoId: nuevosDuelos[0].id,
          nuevaVersion,
          nuevoSerieId,
        },
      });
    }

    return { ok: true as const, archivados: todosIdsAArchivar.length, nuevaVersion, partidos: creados };
  });
}

/**
 * Abre la siguiente ronda eliminatoria (`CUARTOS -> SEMIFINAL` o `SEMIFINAL -> FINAL`)
 * tomando los ganadores `2/3` de todas las series vigentes de `rondaOrigen`,
 * creando series completas de 3 duelos (`D1–D3`) y enlazando `siguientePartidoId`
 * + `slotSiguiente` desde los duelos padre hacia el `D1` de la llave hija.
 */
export async function generarSiguienteRondaEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  rondaOrigen: "CUARTOS" | "SEMIFINAL";
  actor: ActorEvento;
  motivo?: string;
}) {
  const rondaDestino: RondaEliminatoria =
    params.rondaOrigen === "CUARTOS" ? "SEMIFINAL" : "FINAL";

  return db.$transaction(async (tx) => {
    const origen = await tx.partido.findMany({
      where: {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        fase: "ELIMINATORIA",
        ronda: params.rondaOrigen,
        estadoLlave: "OFICIAL",
        esVigente: true,
      },
      orderBy: [{ serieId: "asc" }, { ordenEnSerie: "asc" }, { id: "asc" }],
      select: {
        id: true,
        serieId: true,
        localId: true,
        visitanteId: true,
        situacion: true,
        ganadorId: true,
        versionLlave: true,
        jornada: true,
      },
    });

    if (origen.length === 0) {
      return { ok: false as const, error: `No hay llaves oficiales en ${params.rondaOrigen}.` };
    }

    const existeDestino = await tx.partido.count({
      where: {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        fase: "ELIMINATORIA",
        ronda: rondaDestino,
        esVigente: true,
      },
    });
    if (existeDestino > 0) {
      return { ok: false as const, error: `La ronda ${rondaDestino} ya existe en esta categoría.` };
    }

    // Agrupar por serieId en orden determinista
    const seriesMap = new Map<string, typeof origen>();
    for (const p of origen) {
      const clave = p.serieId ?? `p:${p.id}`;
      const list = seriesMap.get(clave) ?? [];
      list.push(p);
      seriesMap.set(clave, list);
    }

    const series = [...seriesMap.values()];
    const requeridas = params.rondaOrigen === "CUARTOS" ? 4 : 2;
    if (series.length !== requeridas) {
      return {
        ok: false as const,
        error: `Se esperan ${requeridas} llaves en ${params.rondaOrigen} para abrir ${rondaDestino} (hay ${series.length}).`,
      };
    }

    const ganadores: { serieDuelos: typeof origen; ganadorId: number }[] = [];
    for (const duelos of series) {
      const ref = duelos[0];
      if (ref.localId === null || ref.visitanteId === null) {
        return {
          ok: false as const,
          error: `Aún faltan equipos asignados en ${params.rondaOrigen}.`,
        };
      }
      const resumen = resumirSerieEliminatoria(duelos, ref.localId, ref.visitanteId);
      if (!resumen.resuelta || resumen.ganadorId === null) {
        return {
          ok: false as const,
          error: `Aún faltan llaves por definirse (2/3) en ${params.rondaOrigen}.`,
        };
      }
      ganadores.push({ serieDuelos: duelos, ganadorId: resumen.ganadorId });
    }

    const pares: { orden: number; localId: number; visitanteId: number; padres: [typeof origen, typeof origen] }[] = [];
    for (let i = 0; i < ganadores.length; i += 2) {
      pares.push({
        orden: i / 2 + 1,
        localId: ganadores[i].ganadorId,
        visitanteId: ganadores[i + 1].ganadorId,
        padres: [ganadores[i].serieDuelos, ganadores[i + 1].serieDuelos],
      });
    }

    const validacion = validarEquiposSinDuplicados(pares);
    if (!validacion.ok) return validacion;

    const versionActual = Math.max(...origen.map((p) => p.versionLlave));
    const jornadaDestino = Math.max(...origen.map((p) => p.jornada)) + 1;
    const creados = [];

    for (const par of pares) {
      const serieId = construirSerieId({
        fase: "ELIMINATORIA",
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        etiqueta: `${rondaDestino}-${par.orden}`,
        jornada: jornadaDestino,
        localId: par.localId,
        visitanteId: par.visitanteId,
        version: versionActual,
      });

      const nuevosDuelos = [];
      for (let ordenEnSerie = 1; ordenEnSerie <= 3; ordenEnSerie++) {
        const creado = await tx.partido.create({
          data: {
            edicionId: params.edicionId,
            categoriaId: params.categoriaId,
            grupo: "A",
            serieId,
            ordenEnSerie,
            jornada: jornadaDestino,
            localId: par.localId,
            visitanteId: par.visitanteId,
            fase: "ELIMINATORIA",
            ronda: rondaDestino,
            esFinal: rondaDestino === "FINAL",
            estadoLlave: "OFICIAL",
            esVigente: true,
            versionLlave: versionActual,
          },
        });
        nuevosDuelos.push(creado);
      }
      creados.push(...nuevosDuelos);

      // Enlazar ambos padres hacia el D1 de la nueva llave para habilitar Pasa a → y cascada DAG.
      const d1HijoId = nuevosDuelos[0].id;
      await tx.partido.updateMany({
        where: { id: { in: par.padres[0].map((p) => p.id) } },
        data: { siguientePartidoId: d1HijoId, slotSiguiente: "LOCAL" },
      });
      await tx.partido.updateMany({
        where: { id: { in: par.padres[1].map((p) => p.id) } },
        data: { siguientePartidoId: d1HijoId, slotSiguiente: "VISITANTE" },
      });

      await registrarEventoPartido(tx, {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        partidoId: d1HijoId,
        tipo: "CREACION_CRUCE",
        version: versionActual,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo: params.motivo?.trim() || `Apertura de ${rondaDestino} con ganadores de ${params.rondaOrigen}`,
        valorNuevo: {
          ronda: rondaDestino,
          serieId,
          localId: par.localId,
          visitanteId: par.visitanteId,
          estadoLlave: "OFICIAL",
        },
      });
    }

    return { ok: true as const, rondaDestino, partidos: creados };
  });
}

/**
 * Restaura una versión archivada (snapshot) marcando la versión vigente como `ARCHIVADA`
 * y reactivando la versión solicitada sin pérdida de datos (`RESTAURACION_VERSION`).
 */
export async function restaurarVersionLlave(params: {
  edicionId: number;
  categoriaId: number;
  versionDestino: number;
  actor: ActorEvento;
  motivo?: string;
}) {
  return db.$transaction(async (tx) => {
    const destino = await tx.partido.findMany({
      where: {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        fase: "ELIMINATORIA",
        versionLlave: params.versionDestino,
      },
      select: { id: true, versionLlave: true, estadoLlave: true },
    });

    if (destino.length === 0) {
      return { ok: false as const, error: `No existe la versión ${params.versionDestino} para restaurar.` };
    }

    // Archivar vigentes actuales
    await tx.partido.updateMany({
      where: {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        fase: "ELIMINATORIA",
        esVigente: true,
      },
      data: { estadoLlave: "ARCHIVADA", esVigente: false },
    });

    // Reactivar snapshot destino
    await tx.partido.updateMany({
      where: { id: { in: destino.map((d) => d.id) } },
      data: { estadoLlave: "OFICIAL", esVigente: true },
    });

    await registrarEventoPartido(tx, {
      edicionId: params.edicionId,
      categoriaId: params.categoriaId,
      partidoId: destino[0].id,
      tipo: "RESTAURACION_VERSION",
      version: params.versionDestino,
      usuarioId: params.actor.id ?? null,
      usuario: params.actor.usuario,
      motivo: params.motivo?.trim() || `Restauración de versión ${params.versionDestino}`,
      valorNuevo: { versionRestaurada: params.versionDestino, partidos: destino.length },
    });

    return { ok: true as const, restaurados: destino.length, version: params.versionDestino };
  });
}
