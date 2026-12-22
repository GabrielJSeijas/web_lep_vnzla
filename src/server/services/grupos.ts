import "server-only";
import { db } from "../db";
import {
  expandirCrucesASeries,
  generarCrucesHibrido,
  type OpcionesCrucesHibrido,
} from "./cruces";
import { registrarEventoPartido } from "./eventos";

export type ActorEvento = {
  id?: number | null;
  usuario: string;
};

export type GrupoConfiguracionEntrada = {
  grupo: string;
  equipoIds: number[];
};

export type CategoriaGruposBloqueEntrada = {
  categoriaId: number;
  jornadas: number;
  grupos: GrupoConfiguracionEntrada[];
};

const normalizarGrupo = (g?: string) => g?.trim().toUpperCase() || "A";

/**
 * Persiste inicialmente los cruces de fase de grupos en `estadoLlave = BORRADOR`
 * como series completas de 3 duelos (`D1`, `D2`, `D3`) compartiendo `serieId` y `grupo`.
 */
export async function generarBorradorGrupos(params: {
  edicionId: number;
  categoriaId: number;
  equipoIds: number[];
  jornadas: number;
  grupo?: string;
  duelosPorSerie?: number;
  opciones?: OpcionesCrucesHibrido;
}) {
  const grupo = normalizarGrupo(params.grupo);
  const cruces = generarCrucesHibrido(params.equipoIds, params.jornadas, params.opciones);
  if (cruces.length === 0) return { creados: 0, seriesCreadas: 0, partidos: [] };

  const duelos = expandirCrucesASeries(cruces, {
    edicionId: params.edicionId,
    categoriaId: params.categoriaId,
    grupo,
    duelosPorSerie: params.duelosPorSerie ?? 3,
  });

  const partidos = await db.$transaction(async (tx) => {
    if (params.equipoIds.length > 0) {
      await tx.equipo.updateMany({
        where: {
          id: { in: params.equipoIds },
          edicionId: params.edicionId,
          categoriaId: params.categoriaId,
        },
        data: { grupo },
      });
    }

    const creados = [];
    for (const d of duelos) {
      const p = await tx.partido.create({
        data: {
          edicionId: params.edicionId,
          categoriaId: params.categoriaId,
          grupo: d.grupo,
          serieId: d.serieId,
          ordenEnSerie: d.ordenEnSerie,
          jornada: d.jornada,
          localId: d.localId,
          visitanteId: d.visitanteId,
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

  return { creados: partidos.length, seriesCreadas: cruces.length, partidos };
}

/**
 * Generación unificada en bloque para toda la parada (W-07 · 5A).
 * Archiva borradores previos sin borrarlos, actualiza `Equipo.grupo` y crea
 * series completas de 3 duelos (`D1`, `D2`, `D3`) por grupo y categoría.
 */
export async function generarBorradorGruposBloque(params: {
  edicionId: number;
  categorias: CategoriaGruposBloqueEntrada[];
  actor: ActorEvento;
  duelosPorSerie?: number;
  motivo?: string;
}) {
  const categoriasValidas = params.categorias.filter((c) =>
    c.grupos.some((g) => g.equipoIds.length >= 2),
  );
  if (categoriasValidas.length === 0) {
    return { ok: false as const, error: "Ningún grupo tiene al menos 2 equipos aprobados." };
  }

  return db.$transaction(async (tx) => {
    let totalDuelos = 0;
    let totalSeries = 0;

    for (const cat of categoriasValidas) {
      await tx.partido.updateMany({
        where: {
          edicionId: params.edicionId,
          categoriaId: cat.categoriaId,
          fase: "GRUPOS",
          estadoLlave: "BORRADOR",
          esVigente: true,
        },
        data: { estadoLlave: "ARCHIVADA", esVigente: false },
      });

      let seriesCat = 0;
      let duelosCat = 0;

      for (const g of cat.grupos) {
        const grupo = normalizarGrupo(g.grupo);
        if (g.equipoIds.length > 0) {
          await tx.equipo.updateMany({
            where: {
              id: { in: g.equipoIds },
              edicionId: params.edicionId,
              categoriaId: cat.categoriaId,
            },
            data: { grupo },
          });
        }
        if (g.equipoIds.length < 2) continue;

        const cruces = generarCrucesHibrido(g.equipoIds, cat.jornadas);
        const duelos = expandirCrucesASeries(cruces, {
          edicionId: params.edicionId,
          categoriaId: cat.categoriaId,
          grupo,
          duelosPorSerie: params.duelosPorSerie ?? 3,
        });

        for (const d of duelos) {
          await tx.partido.create({
            data: {
              edicionId: params.edicionId,
              categoriaId: cat.categoriaId,
              grupo: d.grupo,
              serieId: d.serieId,
              ordenEnSerie: d.ordenEnSerie,
              jornada: d.jornada,
              localId: d.localId,
              visitanteId: d.visitanteId,
              fase: "GRUPOS",
              estadoLlave: "BORRADOR",
              esVigente: true,
              versionLlave: 1,
            },
          });
        }

        seriesCat += cruces.length;
        duelosCat += duelos.length;
      }

      if (duelosCat > 0) {
        await registrarEventoPartido(tx, {
          edicionId: params.edicionId,
          categoriaId: cat.categoriaId,
          partidoId: null,
          tipo: "CREACION_CRUCE",
          version: 1,
          usuarioId: params.actor.id ?? null,
          usuario: params.actor.usuario,
          motivo: params.motivo?.trim() || "Generación de borrador de grupos",
          valorNuevo: { estadoLlave: "BORRADOR", series: seriesCat, partidos: duelosCat },
        });
      }

      totalSeries += seriesCat;
      totalDuelos += duelosCat;
    }

    return { ok: true as const, seriesCreadas: totalSeries, partidosCreados: totalDuelos };
  });
}

/**
 * Recalcula únicamente los subgrupos afectados tras un movimiento o intercambio
 * de equipos en `BORRADOR`, dejando intactos los grupos no modificados.
 */
export async function recalcularGruposAfectados(params: {
  edicionId: number;
  categoriaId: number;
  gruposAfectados: GrupoConfiguracionEntrada[];
  jornadas: number;
  actor: ActorEvento;
  duelosPorSerie?: number;
  motivo?: string;
}) {
  if (params.gruposAfectados.length === 0) {
    return { ok: false as const, error: "No hay grupos afectados para recalcular." };
  }

  return db.$transaction(async (tx) => {
    const nombresAfectados = params.gruposAfectados.map((g) => normalizarGrupo(g.grupo));

    await tx.partido.updateMany({
      where: {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        fase: "GRUPOS",
        estadoLlave: "BORRADOR",
        esVigente: true,
        grupo: { in: nombresAfectados },
      },
      data: { estadoLlave: "ARCHIVADA", esVigente: false },
    });

    let seriesCreadas = 0;
    let partidosCreados = 0;

    for (const g of params.gruposAfectados) {
      const grupo = normalizarGrupo(g.grupo);
      if (g.equipoIds.length > 0) {
        await tx.equipo.updateMany({
          where: {
            id: { in: g.equipoIds },
            edicionId: params.edicionId,
            categoriaId: params.categoriaId,
          },
          data: { grupo },
        });
      }
      if (g.equipoIds.length < 2) continue;

      const cruces = generarCrucesHibrido(g.equipoIds, params.jornadas);
      const duelos = expandirCrucesASeries(cruces, {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        grupo,
        duelosPorSerie: params.duelosPorSerie ?? 3,
      });

      for (const d of duelos) {
        await tx.partido.create({
          data: {
            edicionId: params.edicionId,
            categoriaId: params.categoriaId,
            grupo: d.grupo,
            serieId: d.serieId,
            ordenEnSerie: d.ordenEnSerie,
            jornada: d.jornada,
            localId: d.localId,
            visitanteId: d.visitanteId,
            fase: "GRUPOS",
            estadoLlave: "BORRADOR",
            esVigente: true,
            versionLlave: 1,
          },
        });
      }

      seriesCreadas += cruces.length;
      partidosCreados += duelos.length;
    }

    await registrarEventoPartido(tx, {
      edicionId: params.edicionId,
      categoriaId: params.categoriaId,
      partidoId: null,
      tipo: "CREACION_CRUCE",
      version: 1,
      usuarioId: params.actor.id ?? null,
      usuario: params.actor.usuario,
      motivo: params.motivo?.trim() || `Recálculo parcial de grupos: ${nombresAfectados.join(", ")}`,
      valorNuevo: { gruposAfectados: nombresAfectados, series: seriesCreadas, partidos: partidosCreados },
    });

    return { ok: true as const, gruposAfectados: nombresAfectados, seriesCreadas, partidosCreados };
  });
}

/**
 * Reasigna un equipo en una serie en `BORRADOR` (los 3 duelos juntos), validando
 * opcionalmente que la modificación se mantenga en la misma jornada y sin auto-enfrentamiento.
 */
export async function reasignarCruceBorradorMismaJornada(params: {
  partidoId: number;
  lado: "LOCAL" | "VISITANTE";
  equipoId: number;
  jornadaEsperada?: number;
  actor?: ActorEvento;
}) {
  return db.$transaction(async (tx) => {
    const p = await tx.partido.findUnique({ where: { id: params.partidoId } });
    if (!p || !p.esVigente || p.estadoLlave !== "BORRADOR") {
      return { ok: false as const, error: "Solo se pueden ajustar cruces vigentes en borrador." };
    }
    if (params.jornadaEsperada !== undefined && p.jornada !== params.jornadaEsperada) {
      return { ok: false as const, error: "Los ajustes manuales solo se permiten entre series de la misma jornada." };
    }
    if (
      (params.lado === "LOCAL" && params.equipoId === p.visitanteId) ||
      (params.lado === "VISITANTE" && params.equipoId === p.localId)
    ) {
      return { ok: false as const, error: "Un equipo no puede enfrentarse a sí mismo." };
    }

    const data = params.lado === "LOCAL" ? { localId: params.equipoId } : { visitanteId: params.equipoId };
    if (p.serieId) {
      await tx.partido.updateMany({
        where: { edicionId: p.edicionId, categoriaId: p.categoriaId, serieId: p.serieId, esVigente: true, estadoLlave: "BORRADOR" },
        data,
      });
    } else {
      await tx.partido.update({ where: { id: p.id }, data });
    }

    if (params.actor) {
      await registrarEventoPartido(tx, {
        edicionId: p.edicionId,
        categoriaId: p.categoriaId,
        partidoId: p.id,
        tipo: "CREACION_CRUCE",
        version: p.versionLlave,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo: "Ajuste manual de cruce en borrador (misma jornada)",
        valorAnterior: { localId: p.localId, visitanteId: p.visitanteId, jornada: p.jornada },
        valorNuevo: { ...data, jornada: p.jornada, serieId: p.serieId },
      });
    }

    return { ok: true as const, partidoId: p.id, serieId: p.serieId };
  });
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
      select: {
        id: true,
        categoriaId: true,
        grupo: true,
        serieId: true,
        ordenEnSerie: true,
        jornada: true,
        localId: true,
        visitanteId: true,
        versionLlave: true,
      },
    });

    if (borradores.length === 0) {
      return { ok: false as const, error: "No hay cruces en borrador para publicar en esta categoría." };
    }

    await tx.partido.updateMany({
      where: { id: { in: borradores.map((b) => b.id) } },
      data: { estadoLlave: "OFICIAL" },
    });

    const vistosSerie = new Set<string>();
    for (const b of borradores) {
      if (b.serieId) {
        if (vistosSerie.has(b.serieId)) continue;
        vistosSerie.add(b.serieId);
      }
      await registrarEventoPartido(tx, {
        edicionId: params.edicionId,
        categoriaId: b.categoriaId,
        partidoId: b.id,
        tipo: "CREACION_CRUCE",
        version: b.versionLlave,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo: params.motivo ?? "Publicación oficial de fase de grupos",
        valorAnterior: { estadoLlave: "BORRADOR" },
        valorNuevo: {
          estadoLlave: "OFICIAL",
          grupo: b.grupo,
          serieId: b.serieId,
          jornada: b.jornada,
          localId: b.localId,
          visitanteId: b.visitanteId,
        },
      });
    }

    return { ok: true as const, publicados: borradores.length };
  });
}

/**
 * Publicación en bloque de todos los grupos en `BORRADOR` de la parada (W-07 · 5A).
 * Valida que ningún grupo con equipos tenga menos de 2 equipos.
 */
export async function publicarGruposBloque(params: {
  edicionId: number;
  actor: ActorEvento;
  motivo?: string;
}) {
  return db.$transaction(async (tx) => {
    const borradores = await tx.partido.findMany({
      where: {
        edicionId: params.edicionId,
        fase: "GRUPOS",
        estadoLlave: "BORRADOR",
        esVigente: true,
      },
      select: {
        id: true,
        categoriaId: true,
        grupo: true,
        serieId: true,
        jornada: true,
        localId: true,
        visitanteId: true,
        versionLlave: true,
      },
    });

    if (borradores.length === 0) {
      return { ok: false as const, error: "No hay cruces en borrador para publicar en esta parada." };
    }

    const equiposPorGrupo = new Map<string, Set<number>>();
    for (const b of borradores) {
      const clave = `${b.categoriaId}:${b.grupo}`;
      const set = equiposPorGrupo.get(clave) ?? new Set<number>();
      if (b.localId !== null) set.add(b.localId);
      if (b.visitanteId !== null) set.add(b.visitanteId);
      equiposPorGrupo.set(clave, set);
    }
    for (const [clave, eqs] of equiposPorGrupo.entries()) {
      if (eqs.size < 2) {
        return { ok: false as const, error: `El grupo ${clave} tiene menos de 2 equipos.` };
      }
    }

    await tx.partido.updateMany({
      where: { id: { in: borradores.map((b) => b.id) } },
      data: { estadoLlave: "OFICIAL" },
    });

    const vistosSerie = new Set<string>();
    const categorias = new Set<number>();
    for (const b of borradores) {
      categorias.add(b.categoriaId);
      if (b.serieId) {
        if (vistosSerie.has(b.serieId)) continue;
        vistosSerie.add(b.serieId);
      }
      await registrarEventoPartido(tx, {
        edicionId: params.edicionId,
        categoriaId: b.categoriaId,
        partidoId: b.id,
        tipo: "CREACION_CRUCE",
        version: b.versionLlave,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo: params.motivo?.trim() || "Publicación oficial de grupos en bloque",
        valorAnterior: { estadoLlave: "BORRADOR" },
        valorNuevo: {
          estadoLlave: "OFICIAL",
          grupo: b.grupo,
          serieId: b.serieId,
          jornada: b.jornada,
          localId: b.localId,
          visitanteId: b.visitanteId,
        },
      });
    }

    return {
      ok: true as const,
      publicados: borradores.length,
      categorias: [...categorias],
    };
  });
}

/**
 * Descarta en bloque todos los borradores de fase de grupos de una parada sin borrarlos
 * (`ARCHIVADA`, `esVigente = false`), exigiendo motivo obligatorio y emitiendo `DESCARTE_BORRADOR`.
 */
export async function descartarBorradorGruposBloque(params: {
  edicionId: number;
  categoriaId?: number;
  actor: ActorEvento;
  motivo: string;
}) {
  const motivo = params.motivo.trim();
  if (!motivo) {
    return { ok: false as const, error: "El motivo es obligatorio para descartar el borrador." };
  }

  return db.$transaction(async (tx) => {
    const where = {
      edicionId: params.edicionId,
      ...(params.categoriaId !== undefined ? { categoriaId: params.categoriaId } : {}),
      fase: "GRUPOS" as const,
      estadoLlave: "BORRADOR" as const,
      esVigente: true,
    };

    const afectados = await tx.partido.findMany({
      where,
      select: { id: true, categoriaId: true },
    });

    if (afectados.length === 0) {
      return { ok: false as const, error: "No hay borradores de grupos para descartar." };
    }

    await tx.partido.updateMany({
      where: { id: { in: afectados.map((a) => a.id) } },
      data: { estadoLlave: "ARCHIVADA", esVigente: false },
    });

    const porCategoria = new Map<number, number>();
    for (const a of afectados) {
      porCategoria.set(a.categoriaId, (porCategoria.get(a.categoriaId) ?? 0) + 1);
    }

    for (const [categoriaId, count] of porCategoria.entries()) {
      await registrarEventoPartido(tx, {
        edicionId: params.edicionId,
        categoriaId,
        partidoId: null,
        tipo: "DESCARTE_BORRADOR",
        version: 1,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo,
        valorAnterior: { estadoLlave: "BORRADOR" },
        valorNuevo: { fase: "GRUPOS", archivados: count },
      });
    }

    return {
      ok: true as const,
      archivados: afectados.length,
      categorias: [...porCategoria.keys()],
    };
  });
}
