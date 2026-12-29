"use server";

import {
  ETIQUETA_TIEBREAK_DESEMPATE,
  partidosPorSerieDe,
} from "@/lib/jornadas/formato-torneo";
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
  /** Solo Regiones (INTERIOR): tie-break normal cuando los 2 partidos quedan 1–1. */
  tiebreak?: SetDuelo | null;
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

    const esInterior = base.edicion.formato !== "CARACAS";
    const maxDuelos = partidosPorSerieDe(base.edicion.formato);
    const ordenesPermitidos = (maxDuelos === 2 ? [1, 2] : [1, 2, 3]) as readonly (1 | 2 | 3)[];

    // 1. Validar que ningún jugador se repita en los partidos de la serie
    const duelosFiltrados = params.duelos.filter((d) =>
      (ordenesPermitidos as readonly number[]).includes(d.orden),
    );
    const valAlineacion = validarAlineacionSerie(
      duelosFiltrados.map((d) => ({
        orden: d.orden,
        localJugadoresIds: d.localJugadoresIds,
        visitanteJugadoresIds: d.visitanteJugadoresIds,
      })),
    );
    if (!valAlineacion.ok) {
      return { ok: false, mensaje: valAlineacion.error };
    }

    // 2. Validar pertenencia y estado APROBADO (o que ya estuviera asignado en esta serie)
    const todosLocalIds = duelosFiltrados.flatMap((d) => d.localJugadoresIds);
    const todosVisIds = duelosFiltrados.flatMap((d) => d.visitanteJugadoresIds);
    const todosIds = [...new Set([...todosLocalIds, ...todosVisIds])];

    if (todosIds.length > 0) {
      const [jugadoresDb, alineacionPrevia] = await Promise.all([
        db.jugador.findMany({
          where: { id: { in: todosIds } },
          select: { id: true, equipoId: true, estado: true },
        }),
        db.partidoJugador.findMany({
          where: {
            partido: {
              edicionId: base.edicionId,
              esVigente: true,
              OR: [
                { id: base.id },
                ...(base.serieId
                  ? [{ serieId: base.serieId, localId: base.localId, visitanteId: base.visitanteId }]
                  : []),
              ],
            },
          },
          select: { jugadorId: true, lado: true },
        }),
      ]);
      const yaAsignadosLocal = new Set(
        alineacionPrevia.filter((a) => a.lado === "LOCAL").map((a) => a.jugadorId),
      );
      const yaAsignadosVis = new Set(
        alineacionPrevia.filter((a) => a.lado === "VISITANTE").map((a) => a.jugadorId),
      );
      const porId = new Map(jugadoresDb.map((j) => [j.id, j]));
      for (const jId of todosLocalIds) {
        const j = porId.get(jId);
        const permitido = j && j.equipoId === base.localId && (j.estado === "APROBADO" || yaAsignadosLocal.has(jId));
        if (!permitido) {
          return {
            ok: false,
            mensaje: "Todos los jugadores locales seleccionados deben estar aprobados en ese equipo.",
          };
        }
      }
      for (const jId of todosVisIds) {
        const j = porId.get(jId);
        const permitido = j && j.equipoId === base.visitanteId && (j.estado === "APROBADO" || yaAsignadosVis.has(jId));
        if (!permitido) {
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
        select: {
          id: true,
          ordenEnSerie: true,
          etiqueta: true,
          situacion: true,
          ganadorId: true,
          sets: { orderBy: { numero: "asc" }, select: { juegosLocal: true, juegosVisitante: true } },
          alineacion: { select: { lado: true } },
        },
      });
      const idPorOrden = new Map<number, number>();
      for (const ex of existentes) idPorOrden.set(ex.ordenEnSerie, ex.id);
      if (!idPorOrden.has(1)) idPorOrden.set(1, base.id);

      const esCorreccion = existentes.some(
        (ex) => ex.situacion === "JUGADO" || ex.situacion === "WO",
      );
      const valorAnterior = {
        duelos: existentes
          .filter((ex) => ex.etiqueta !== ETIQUETA_TIEBREAK_DESEMPATE)
          .sort((a, b) => a.ordenEnSerie - b.ordenEnSerie)
          .map((ex) => ({
            orden: ex.ordenEnSerie,
            situacion: ex.situacion,
            ganadorId: ex.ganadorId,
            sets: ex.sets.map((s) => `${s.juegosLocal}-${s.juegosVisitante}`),
            alineacionLocal: ex.alineacion.filter((a) => a.lado === "LOCAL").length,
            alineacionVisitante: ex.alineacion.filter((a) => a.lado === "VISITANTE").length,
          })),
      };
      const resumenDuelosNuevo: {
        orden: number;
        situacion: string;
        ganadorId: number | null;
        sets: string[];
        alineacionLocal: number;
        alineacionVisitante: number;
      }[] = [];

      let winsLocal = 0;
      let winsVis = 0;

      for (const orden of ordenesPermitidos) {
        const duelo = duelosFiltrados.find((d) => d.orden === orden);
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
          if (duelo.ganadorWoId === base.localId) winsLocal += 1;
          else winsVis += 1;
          await tx.partido.update({
            where: { id: partidoId },
            data: { situacion: "WO", ganadorId: duelo.ganadorWoId },
          });
          resumenDuelosNuevo.push({
            orden,
            situacion: "WO",
            ganadorId: duelo.ganadorWoId,
            sets: [],
            alineacionLocal: duelo.localJugadoresIds.length,
            alineacionVisitante: duelo.visitanteJugadoresIds.length,
          });
        } else if (duelo.sets.length >= 2) {
          const ganadorId = calcularGanadorDuelo(duelo.sets, base.localId!, base.visitanteId!);
          if (!ganadorId) {
            throw new Error(`El Partido ${orden} no tiene un ganador claro en los sets ingresados.`);
          }
          if (ganadorId === base.localId) winsLocal += 1;
          else winsVis += 1;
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
          resumenDuelosNuevo.push({
            orden,
            situacion: "JUGADO",
            ganadorId,
            sets: duelo.sets.slice(0, 3).map((s) => `${s.local}-${s.visitante}`),
            alineacionLocal: duelo.localJugadoresIds.length,
            alineacionVisitante: duelo.visitanteJugadoresIds.length,
          });
        } else {
          await tx.partido.update({
            where: { id: partidoId },
            data: { situacion: "PROGRAMADO", ganadorId: null },
          });
          resumenDuelosNuevo.push({
            orden,
            situacion: "PROGRAMADO",
            ganadorId: null,
            sets: [],
            alineacionLocal: duelo.localJugadoresIds.length,
            alineacionVisitante: duelo.visitanteJugadoresIds.length,
          });
        }
      }

      // En Regiones (INTERIOR), si los 2 partidos terminan 1–1, el tie-break normal
      // se guarda en ordenEnSerie: 3 con etiqueta TIEBREAK_DESEMPATE (suma 1 set ganado, NO 1 partido).
      if (esInterior) {
        const tbExistente = await tx.partido.findFirst({
          where: {
            edicionId: base.edicionId,
            esVigente: true,
            serieId: serieIdFinal,
            etiqueta: ETIQUETA_TIEBREAK_DESEMPATE,
          },
          select: { id: true },
        });
        const necesitaTb = winsLocal === 1 && winsVis === 1;
        const tbValido =
          params.tiebreak &&
          params.tiebreak.local !== params.tiebreak.visitante;

        if (necesitaTb && tbValido && params.tiebreak) {
          const ganadorTbId =
            params.tiebreak.local > params.tiebreak.visitante
              ? base.localId!
              : base.visitanteId!;
          let tbId = tbExistente?.id;
          if (!tbId) {
            const creado = await tx.partido.create({
              data: {
                edicionId: base.edicionId,
                categoriaId: base.categoriaId,
                grupo: base.grupo,
                serieId: serieIdFinal,
                ordenEnSerie: 3,
                jornada: base.jornada,
                fecha: base.fecha,
                hora: base.hora,
                cancha: base.cancha,
                etiqueta: ETIQUETA_TIEBREAK_DESEMPATE,
                esFinal: base.esFinal,
                fase: base.fase,
                ronda: base.ronda,
                versionLlave: base.versionLlave,
                estadoLlave: "OFICIAL",
                esVigente: true,
                localId: base.localId,
                visitanteId: base.visitanteId,
                situacion: "JUGADO",
                ganadorId: ganadorTbId,
              },
              select: { id: true },
            });
            tbId = creado.id;
          } else {
            await tx.partido.update({
              where: { id: tbId },
              data: { situacion: "JUGADO", ganadorId: ganadorTbId, cancha: base.cancha },
            });
            await tx.partidoSet.deleteMany({ where: { partidoId: tbId } });
          }
          await tx.partidoSet.create({
            data: {
              partidoId: tbId,
              numero: 1,
              juegosLocal: Math.max(0, Math.floor(params.tiebreak.local)),
              juegosVisitante: Math.max(0, Math.floor(params.tiebreak.visitante)),
              superTiebreak: true,
            },
          });
        } else if (tbExistente) {
          await tx.partidoSet.deleteMany({ where: { partidoId: tbExistente.id } });
          await tx.partido.delete({ where: { id: tbExistente.id } });
        }
      }

      await tx.eventoPartido.create({
        data: {
          edicionId: base.edicionId,
          categoriaId: base.categoriaId,
          partidoId: base.id,
          tipo: esCorreccion ? "CORRECCION_RESULTADO" : "CARGA_RESULTADO",
          version: base.versionLlave,
          usuarioId: sesion.id,
          usuario: sesion.usuario,
          motivo:
            params.motivo?.trim() ||
            (esCorreccion
              ? "Corrección de serie (alineaciones y resultados)"
              : "Carga de serie (alineaciones y resultados)"),
          valorAnterior,
          valorNuevo: {
            duelos: resumenDuelosNuevo,
            ...(esInterior && winsLocal === 1 && winsVis === 1 && params.tiebreak
              ? { supertieDesempate: `${params.tiebreak.local}-${params.tiebreak.visitante}` }
              : {}),
          },
        },
      });
    });

    await resolverReglasPorPosicion(base.edicionId, base.categoriaId);

    invalidar(TAGS.partidos, TAGS.tabla(base.edicionId));
    return { ok: true, mensaje: "Serie guardada (alineaciones y resultados)." };
  });
}
