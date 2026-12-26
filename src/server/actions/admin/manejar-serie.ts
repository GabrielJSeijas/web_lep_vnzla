"use server";

import {
  calcularGanadorDuelo,
  validarAlineacionSerie,
  type SetDuelo,
} from "@/lib/jornadas/serie-validacion";
import type { Resultado } from "@/lib/resultado";
import { TAGS } from "@/lib/tags";
import { resolverReglasPorPosicion } from "../../adapters/armar-torneo/resolver";
import { db } from "../../db";
import { puedeEditarResultadoEnEdicion } from "../../services/ediciones-fase";
import { accion, invalidar } from "./base";

const ROLES_OPERATIVOS = ["ADMIN", "MESA_TECNICA"] as const;

export interface GuardarDueloSerieInput {
  orden: 1 | 2 | 3;
  localJugadoresIds: number[];
  visitanteJugadoresIds: number[];
  sets: SetDuelo[];
  wo: boolean;
  ganadorWoId?: number | null;
}

export async function guardarSerieCompletaAction(params: {
  partidoBaseId: number;
  duelos: GuardarDueloSerieInput[];
  motivo?: string;
}): Promise<Resultado> {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const base = await db.partido.findUnique({
      where: { id: params.partidoBaseId },
      select: {
        id: true,
        edicionId: true,
        categoriaId: true,
        grupo: true,
        serieId: true,
        ordenEnSerie: true,
        jornada: true,
        fecha: true,
        hora: true,
        cancha: true,
        etiqueta: true,
        esFinal: true,
        fase: true,
        ronda: true,
        versionLlave: true,
        estadoLlave: true,
        esVigente: true,
        localId: true,
        visitanteId: true,
        edicion: { select: { id: true, situacion: true, estadoJornadas: true, formato: true } },
      },
    });

    if (!base || !base.esVigente) {
      return { ok: false, mensaje: "La serie no existe o no está vigente." };
    }
    if (base.edicion.estadoJornadas !== "PUBLICADAS" || base.estadoLlave !== "OFICIAL") {
      return { ok: false, mensaje: "Solo se puede manejar una serie ya publicada." };
    }
    if (base.localId == null || base.visitanteId == null) {
      return {
        ok: false,
        mensaje: "Faltan equipos asignados en esta serie todavía.",
      };
    }
    if (!puedeEditarResultadoEnEdicion(sesion.rol, base.edicion.situacion, base.ronda)) {
      return {
        ok: false,
        mensaje:
          base.edicion.situacion === "FINALIZADA"
            ? "La edición está FINALIZADA: solo el Administrador puede editar eliminatorias."
            : "No tienes permisos para editar esta serie.",
      };
    }
    if (base.edicion.situacion === "FINALIZADA" && !params.motivo?.trim()) {
      return {
        ok: false,
        mensaje: "Indica un motivo para corregir resultados en una edición finalizada.",
      };
    }

    // 1. Validar que ningún jugador se repita en los 3 partidos de la serie
    const valAlineacion = validarAlineacionSerie(
      params.duelos.map((d) => ({
        orden: d.orden,
        localJugadoresIds: d.localJugadoresIds,
        visitanteJugadoresIds: d.visitanteJugadoresIds,
      })),
    );
    if (!valAlineacion.ok) {
      return { ok: false, mensaje: valAlineacion.error };
    }

    // 2. Validar pertenencia y estado APROBADO de los jugadores seleccionados
    const todosLocalIds = params.duelos.flatMap((d) => d.localJugadoresIds);
    const todosVisIds = params.duelos.flatMap((d) => d.visitanteJugadoresIds);
    const todosIds = [...new Set([...todosLocalIds, ...todosVisIds])];

    if (todosIds.length > 0) {
      const jugadoresDb = await db.jugador.findMany({
        where: { id: { in: todosIds } },
        select: { id: true, equipoId: true, estado: true },
      });
      const porId = new Map(jugadoresDb.map((j) => [j.id, j]));
      for (const jId of todosLocalIds) {
        const j = porId.get(jId);
        if (!j || j.equipoId !== base.localId || j.estado !== "APROBADO") {
          return {
            ok: false,
            mensaje: "Todos los jugadores locales seleccionados deben estar aprobados en ese equipo.",
          };
        }
      }
      for (const jId of todosVisIds) {
        const j = porId.get(jId);
        if (!j || j.equipoId !== base.visitanteId || j.estado !== "APROBADO") {
          return {
            ok: false,
            mensaje: "Todos los jugadores visitantes seleccionados deben estar aprobados en ese equipo.",
          };
        }
      }
    }

    // 3. Garantizar un `serieId` único si el borrador original compartió clave entre partidos
    let serieIdFinal = base.serieId ?? `SERIE-${base.id}`;
    if (base.serieId) {
      const hermanosDistintos = await db.partido.count({
        where: {
          edicionId: base.edicionId,
          esVigente: true,
          serieId: base.serieId,
          OR: [
            { localId: { not: base.localId } },
            { visitanteId: { not: base.visitanteId } },
          ],
        },
      });
      if (hermanosDistintos > 0) {
        serieIdFinal = `SERIE-${base.id}`;
      }
    }

    // 4. Guardar los 3 partidos (D1, D2, D3), sus alineaciones y resultados atómicamente
    await db.$transaction(async (tx) => {
      if (base.serieId !== serieIdFinal) {
        await tx.partido.update({
          where: { id: base.id },
          data: { serieId: serieIdFinal, ordenEnSerie: 1 },
        });
      }

      const existentes = await tx.partido.findMany({
        where: { edicionId: base.edicionId, esVigente: true, serieId: serieIdFinal },
        select: { id: true, ordenEnSerie: true },
      });
      const idPorOrden = new Map<number, number>();
      for (const ex of existentes) idPorOrden.set(ex.ordenEnSerie, ex.id);
      if (!idPorOrden.has(1)) idPorOrden.set(1, base.id);

      for (const orden of [1, 2, 3] as const) {
        const duelo = params.duelos.find((d) => d.orden === orden);
        if (!duelo) continue;

        let partidoId = idPorOrden.get(orden);
        if (!partidoId) {
          const creado = await tx.partido.create({
            data: {
              edicionId: base.edicionId,
              categoriaId: base.categoriaId,
              grupo: base.grupo,
              serieId: serieIdFinal,
              ordenEnSerie: orden,
              jornada: base.jornada,
              fecha: base.fecha,
              hora: base.hora,
              cancha: base.cancha,
              etiqueta: base.etiqueta,
              esFinal: base.esFinal,
              fase: base.fase,
              ronda: base.ronda,
              versionLlave: base.versionLlave,
              estadoLlave: "OFICIAL",
              esVigente: true,
              localId: base.localId,
              visitanteId: base.visitanteId,
              situacion: "PROGRAMADO",
            },
            select: { id: true },
          });
          partidoId = creado.id;
        } else {
          await tx.partido.update({
            where: { id: partidoId },
            data: {
              cancha: base.cancha,
              localId: base.localId,
              visitanteId: base.visitanteId,
            },
          });
        }

        // Alineaciones del duelo (reemplazo limpio)
        await tx.partidoJugador.deleteMany({ where: { partidoId } });
        const filasAlineacion = [
          ...duelo.localJugadoresIds.map((jugadorId) => ({
            partidoId,
            jugadorId,
            equipoId: base.localId!,
            lado: "LOCAL" as const,
          })),
          ...duelo.visitanteJugadoresIds.map((jugadorId) => ({
            partidoId,
            jugadorId,
            equipoId: base.visitanteId!,
            lado: "VISITANTE" as const,
          })),
        ];
        if (filasAlineacion.length > 0) {
          await tx.partidoJugador.createMany({ data: filasAlineacion });
        }

        // Marcador del duelo
        await tx.partidoSet.deleteMany({ where: { partidoId } });

        if (duelo.wo && (duelo.ganadorWoId === base.localId || duelo.ganadorWoId === base.visitanteId)) {
          await tx.partido.update({
            where: { id: partidoId },
            data: { situacion: "WO", ganadorId: duelo.ganadorWoId },
          });
        } else if (duelo.sets.length >= 2) {
          const ganadorId = calcularGanadorDuelo(duelo.sets, base.localId!, base.visitanteId!);
          if (!ganadorId) {
            throw new Error(`El Partido ${orden} no tiene un ganador claro en los sets ingresados.`);
          }
          await tx.partidoSet.createMany({
            data: duelo.sets.slice(0, 3).map((s, idx) => ({
              partidoId,
              numero: idx + 1,
              juegosLocal: Math.max(0, Math.floor(s.local)),
              juegosVisitante: Math.max(0, Math.floor(s.visitante)),
              superTiebreak: idx === 2,
            })),
          });
          await tx.partido.update({
            where: { id: partidoId },
            data: { situacion: "JUGADO", ganadorId },
          });
        } else {
          await tx.partido.update({
            where: { id: partidoId },
            data: { situacion: "PROGRAMADO", ganadorId: null },
          });
        }
      }

      await tx.eventoPartido.create({
        data: {
          edicionId: base.edicionId,
          categoriaId: base.categoriaId,
          partidoId: base.id,
          tipo: "CARGA_RESULTADO",
          version: base.versionLlave,
          usuarioId: sesion.id,
          usuario: sesion.usuario,
          motivo: params.motivo?.trim() || "Actualización de serie (alineaciones y resultados)",
        },
      });
    });

    if (base.edicion.formato === "CARACAS") {
      await resolverReglasPorPosicion(base.edicionId, base.categoriaId);
    }

    invalidar(TAGS.partidos, TAGS.tabla(base.edicionId));
    return { ok: true, mensaje: "Serie guardada (alineaciones y resultados)." };
  });
}
