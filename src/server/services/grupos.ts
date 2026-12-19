import "server-only";
import { db } from "../db";
import { generarCrucesHibrido, type OpcionesCrucesHibrido } from "./cruces";
import { registrarEventoPartido } from "./eventos";

export type ActorEvento = {
  id?: number | null;
  usuario: string;
};

/**
 * Persiste inicialmente los cruces de fase de grupos en `estadoLlave = BORRADOR`
 * para que Mesa Técnica pueda revisarlos/editarlos antes de publicar (RF-02 / DEC-01).
 */
export async function generarBorradorGrupos(params: {
  edicionId: number;
  categoriaId: number;
  equipoIds: number[];
  jornadas: number;
  opciones?: OpcionesCrucesHibrido;
}) {
  const cruces = generarCrucesHibrido(params.equipoIds, params.jornadas, params.opciones);
  if (cruces.length === 0) return { creados: 0, partidos: [] };

  const partidos = await db.$transaction(async (tx) => {
    const creados = [];
    for (const c of cruces) {
      const p = await tx.partido.create({
        data: {
          edicionId: params.edicionId,
          categoriaId: params.categoriaId,
          jornada: c.jornada,
          localId: c.localId,
          visitanteId: c.visitanteId,
          fase: "GRUPOS",
          estadoLlave: "BORRADOR",
          esVigente: true,
          versionLlave: 1,
        },
      });
      creados.push(p);
    }
    return creados;
  });

  return { creados: partidos.length, partidos };
}

/**
 * Promueve todos los partidos de fase de grupos en `BORRADOR` de una categoría a `OFICIAL`
 * en una única transacción atómica, emitiendo el ticket inmutable `CREACION_CRUCE`.
 */
export async function publicarGrupos(params: {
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
        fase: "GRUPOS",
        estadoLlave: "BORRADOR",
        esVigente: true,
      },
      select: { id: true, jornada: true, localId: true, visitanteId: true, versionLlave: true },
    });

    if (borradores.length === 0) {
      return { ok: false as const, error: "No hay cruces en borrador para publicar en esta categoría." };
    }

    await tx.partido.updateMany({
      where: { id: { in: borradores.map((b) => b.id) } },
      data: { estadoLlave: "OFICIAL" },
    });

    for (const b of borradores) {
      await registrarEventoPartido(tx, {
        edicionId: params.edicionId,
        partidoId: b.id,
        tipo: "CREACION_CRUCE",
        version: b.versionLlave,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo: params.motivo ?? "Publicación oficial de fase de grupos",
        valorAnterior: { estadoLlave: "BORRADOR" },
        valorNuevo: {
          estadoLlave: "OFICIAL",
          jornada: b.jornada,
          localId: b.localId,
          visitanteId: b.visitanteId,
        },
      });
    }

    return { ok: true as const, publicados: borradores.length };
  });
}
