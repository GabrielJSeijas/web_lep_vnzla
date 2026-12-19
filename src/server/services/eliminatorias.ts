import "server-only";
import type { RondaEliminatoria, SituacionPartido } from "@prisma/client";
import { db } from "../db";
import { registrarEventoPartido } from "./eventos";
import type { ActorEvento } from "./grupos";

export type LlaveSugerida = {
  orden: number;
  localId: number;
  visitanteId: number;
};

const EQUIPOS_POR_RONDA: Record<RondaEliminatoria, number> = {
  FINAL: 2,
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
 * Si no se pasan `llavesPersonalizadas`, calcula la sugerencia por ranking vigente.
 */
export async function generarBorradorEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
  rankingEquipoIds: number[];
  llavesPersonalizadas?: { localId: number; visitanteId: number }[];
  jornada?: number;
}) {
  const llaves = params.llavesPersonalizadas
    ? { ok: true as const, llaves: params.llavesPersonalizadas.map((l, i) => ({ orden: i + 1, ...l })) }
    : sugerirLlavesPorRanking(params.rankingEquipoIds, params.ronda);

  if (!llaves.ok) return llaves;

  const validacion = validarEquiposSinDuplicados(llaves.llaves);
  if (!validacion.ok) return validacion;

  const creados = await db.$transaction(async (tx) => {
    const out = [];
    for (const l of llaves.llaves) {
      const p = await tx.partido.create({
        data: {
          edicionId: params.edicionId,
          categoriaId: params.categoriaId,
          jornada: params.jornada ?? 1,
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
    return out;
  });

  return { ok: true as const, partidos: creados };
}

/**
 * Cancela/archiva todos los borradores vigentes de una ronda eliminatoria sin borrarlos.
 */
export async function archivarBorradorEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
}) {
  const res = await db.partido.updateMany({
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
  return { ok: true as const, archivados: res.count };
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

    // Recorrer descendientes en el DAG
    const cadena = [raiz];
    let siguienteId = raiz.siguientePartidoId;
    while (siguienteId !== null) {
      const hijo = await tx.partido.findUnique({ where: { id: siguienteId } });
      if (!hijo || !hijo.esVigente) break;
      cadena.push(hijo);
      siguienteId = hijo.siguientePartidoId;
    }

    const nuevaVersion = raiz.versionLlave + 1;

    // Archivar cadena vigente
    await tx.partido.updateMany({
      where: { id: { in: cadena.map((p) => p.id) } },
      data: { estadoLlave: "ARCHIVADA", esVigente: false },
    });

    // Crear nueva versión limpia de atrás hacia adelante para enlazar `siguientePartidoId`
    const nuevosPorOriginal = new Map<number, number>();
    const creados = [];

    for (let i = cadena.length - 1; i >= 0; i--) {
      const orig = cadena[i];
      const nuevoSiguienteId =
        orig.siguientePartidoId !== null
          ? (nuevosPorOriginal.get(orig.siguientePartidoId) ?? null)
          : null;

      const nuevo = await tx.partido.create({
        data: {
          edicionId: orig.edicionId,
          categoriaId: orig.categoriaId,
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
      nuevosPorOriginal.set(orig.id, nuevo.id);
      creados.unshift(nuevo);

      await registrarEventoPartido(tx, {
        edicionId: orig.edicionId,
        partidoId: orig.id,
        tipo: i === 0 ? "REAPERTURA_LLAVE" : "INVALIDACION_CASCADA",
        version: orig.versionLlave,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo,
        valorAnterior: { estadoLlave: orig.estadoLlave, esVigente: true, ganadorId: orig.ganadorId },
        valorNuevo: { estadoLlave: "ARCHIVADA", esVigente: false, reemplazoId: nuevo.id, nuevaVersion },
      });
    }

    return { ok: true as const, archivados: cadena.length, nuevaVersion, partidos: creados };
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
