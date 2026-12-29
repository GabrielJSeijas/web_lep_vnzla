"use server";

import type { GuardarArmadoInput } from "@/lib/jornadas/armar-torneo-tipos";
import { asignarCanchasAutomatico, validarCambioCancha } from "@/lib/jornadas/auto-canchas";
import { esquemaEditarSeriePublicada, type EntradaEditarSeriePublicada } from "@/lib/jornadas/editar-publicada";
import { opcionesHorarioDeEdicion, validarHorasBloques } from "@/lib/jornadas/formato-torneo";
import type { Resultado } from "@/lib/resultado";
import { TAGS } from "@/lib/tags";
import { publicarArmadoTorneo } from "../../adapters/armar-torneo";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { puedeEditarEdicion } from "../../services/ediciones-fase";
import { accion, invalidar } from "./base";

const SOLO_ADMIN = ["ADMIN"] as const;
const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

export async function reiniciarArmadoAction(edicionId: number): Promise<Resultado> {
  return accion(SOLO_ADMIN, async (sesion) => {
    const ed = await db.edicion.findUnique({
      where: { id: edicionId },
      select: { id: true, situacion: true, estadoJornadas: true },
    });
    if (!ed) return { ok: false, mensaje: "La parada no existe." };
    if (ed.situacion === "FINALIZADA") {
      return { ok: false, mensaje: "La parada está finalizada." };
    }
    if (ed.estadoJornadas === "PUBLICADAS") {
      return { ok: false, mensaje: "No puedes reiniciar un torneo ya publicado." };
    }

    const borrados = await db.$transaction(async (tx) => {
      const del = await tx.partido.deleteMany({
        where: { edicionId: ed.id, estadoLlave: "BORRADOR" },
      });
      await tx.equipo.updateMany({
        where: { edicionId: ed.id, situacion: "APROBADO" },
        data: { grupo: "A" },
      });
      return del.count;
    });

    await registrar(sesion, "ARMADO_REINICIAR", "Edicion", ed.id, {
      partidosBorradorEliminados: borrados,
    });

    invalidar(TAGS.partidos, TAGS.tabla(edicionId), TAGS.edicion(edicionId));
    return {
      ok: true,
      mensaje: "Armado reiniciado. Tus equipos aprobados siguen intactos.",
    };
  });
}

/**
 * Actualiza las horas de bloques de una edición (solo ADMIN) y propaga el cambio
 * por índice a todos los partidos BORRADOR de todas las jornadas.
 */
export async function actualizarHorasBloquesAction(
  edicionId: number,
  horas: string[],
): Promise<Resultado & { horas?: string[] }> {
  const res = await accion(SOLO_ADMIN, async (sesion) => {
    const val = validarHorasBloques(horas);
    if (!val.ok) return { ok: false, mensaje: val.error };

    const ed = await db.edicion.findUnique({
      where: { id: edicionId },
      select: { id: true, formato: true, situacion: true, estadoJornadas: true, horasBloques: true },
    });
    if (!ed) return { ok: false, mensaje: "La parada no existe." };
    if (ed.situacion === "FINALIZADA") {
      return { ok: false, mensaje: "La parada está finalizada." };
    }
    if (ed.estadoJornadas === "PUBLICADAS") {
      return { ok: false, mensaje: "El torneo ya está publicado. Edita los horarios partido por partido en Horarios y Resultados." };
    }

    const horasPrevias = opcionesHorarioDeEdicion(ed.formato, ed.horasBloques).map((h) => h.value);
    const nuevas = val.horas;

    await db.$transaction(async (tx) => {
      await tx.edicion.update({
        where: { id: ed.id },
        data: { horasBloques: nuevas },
      });
      // Re-mapear por índice (bloque 1 → bloque 1, etc.) en todas las jornadas borrador.
      for (let i = 0; i < Math.min(horasPrevias.length, nuevas.length); i++) {
        const oldH = horasPrevias[i]!;
        const newH = nuevas[i]!;
        if (oldH !== newH) {
          await tx.partido.updateMany({
            where: { edicionId: ed.id, estadoLlave: "BORRADOR", hora: oldH },
            data: { hora: newH },
          });
        }
      }
    });

    await registrar(sesion, "ARMADO_HORAS_EDITAR", "Edicion", ed.id, {
      horasAnteriores: horasPrevias,
      horasNuevas: nuevas,
    });

    invalidar(TAGS.ediciones, TAGS.edicion(edicionId), TAGS.partidos);
    return {
      ok: true,
      mensaje: "Horarios de bloques actualizados para todas las jornadas.",
      horas: nuevas,
    } as Resultado;
  });
  return res as Resultado & { horas?: string[] };
}

export async function publicarArmadoAction(
  edicionId: number,
  input: GuardarArmadoInput,
): Promise<Resultado> {
  return accion(SOLO_ADMIN, async (sesion) => {
    try {
      await publicarArmadoTorneo(edicionId, input, {
        id: sesion.id,
        usuario: sesion.usuario,
        rol: sesion.rol,
      });
    } catch (e) {
      return {
        ok: false,
        mensaje: e instanceof Error ? e.message : "No se pudo publicar el torneo.",
      };
    }
    invalidar(TAGS.partidos, TAGS.tabla(edicionId), TAGS.edicion(edicionId));
    return { ok: true, mensaje: "Torneo publicado." };
  });
}

/**
 * Permite a ADMIN y MESA_TECNICA asignar o cambiar la cancha de un partido ya
 * publicado sin recrear el enfrentamiento ni alterar su horario base.
 */
export async function asignarCanchaPartidoAction(params: {
  partidoId: number;
  cancha: string | null;
}): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const p = await db.partido.findUnique({
      where: { id: params.partidoId },
      select: {
        id: true,
        edicionId: true,
        categoriaId: true,
        serieId: true,
        localId: true,
        visitanteId: true,
        jornada: true,
        hora: true,
        cancha: true,
        versionLlave: true,
        estadoLlave: true,
        edicion: { select: { situacion: true } },
      },
    });
    if (!p) return { ok: false, mensaje: "El partido no existe." };
    if (p.edicion.situacion === "FINALIZADA") {
      return { ok: false, mensaje: "La parada está finalizada." };
    }
    if (p.estadoLlave !== "OFICIAL") {
      return { ok: false, mensaje: "Solo se asignan canchas a partidos publicados." };
    }
    const canchaLimpia = params.cancha?.trim() ? params.cancha.trim().slice(0, 20) : null;

    if (canchaLimpia) {
      const bloque = await db.partido.findMany({
        where: {
          edicionId: p.edicionId,
          esVigente: true,
          estadoLlave: "OFICIAL",
          ordenEnSerie: 1,
          jornada: p.jornada,
          hora: p.hora,
        },
        select: { id: true, jornada: true, hora: true, cancha: true },
      });
      const check = validarCambioCancha(bloque, p.id, canchaLimpia);
      if (!check.ok) {
        return {
          ok: false,
          mensaje: `La Cancha ${canchaLimpia} ya está ocupada en este bloque horario.`,
        };
      }
    }

    if (p.serieId && p.localId != null && p.visitanteId != null) {
      await db.partido.updateMany({
        where: {
          edicionId: p.edicionId,
          esVigente: true,
          serieId: p.serieId,
          localId: p.localId,
          visitanteId: p.visitanteId,
        },
        data: { cancha: canchaLimpia },
      });
    } else {
      await db.partido.update({
        where: { id: p.id },
        data: { cancha: canchaLimpia },
      });
    }
    await db.eventoPartido.create({
      data: {
        edicionId: p.edicionId,
        categoriaId: p.categoriaId,
        partidoId: p.id,
        tipo: "MOVIMIENTO_CANCHA",
        version: p.versionLlave,
        usuarioId: sesion.id,
        usuario: sesion.usuario,
        motivo: canchaLimpia ? `Cancha asignada: ${canchaLimpia}` : "Cancha liberada",
        valorAnterior: { cancha: p.cancha },
        valorNuevo: { cancha: canchaLimpia },
      },
    });
    invalidar(TAGS.partidos);
    return {
      ok: true,
      mensaje: canchaLimpia ? `Cancha ${canchaLimpia} asignada.` : "Cancha liberada.",
    };
  });
}

/**
 * Asigna canchas automáticamente (1..canchas de la sede) para todos los partidos
 * sin cancha en una jornada (o en toda la parada) sin provocar choques en el mismo bloque.
 */
export async function asignarCanchasAutomaticoAction(params: {
  edicionId: number;
  jornada?: number;
}): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const ed = await db.edicion.findUnique({
      where: { id: params.edicionId },
      select: {
        id: true,
        situacion: true,
        estadoJornadas: true,
        sede: { select: { canchas: true } },
      },
    });
    if (!ed) return { ok: false, mensaje: "La parada no existe." };
    if (ed.situacion === "FINALIZADA") {
      return { ok: false, mensaje: "La parada está finalizada." };
    }
    if (ed.estadoJornadas !== "PUBLICADAS") {
      return { ok: false, mensaje: "Publica primero el torneo en Armar torneo." };
    }

    const totalCanchas = ed.sede?.canchas && ed.sede.canchas > 0 ? ed.sede.canchas : 5;
    const partidos = await db.partido.findMany({
      where: {
        edicionId: ed.id,
        esVigente: true,
        estadoLlave: "OFICIAL",
        ...(params.jornada != null ? { jornada: params.jornada } : {}),
      },
      select: {
        id: true,
        categoriaId: true,
        versionLlave: true,
        jornada: true,
        hora: true,
        cancha: true,
      },
    });
    const metaPorId = new Map(partidos.map((p) => [p.id, p]));

    const { cambios, sinCancha } = asignarCanchasAutomatico(partidos, totalCanchas);
    if (cambios.length > 0) {
      await db.$transaction([
        ...cambios.map((c) =>
          db.partido.update({
            where: { id: c.id },
            data: { cancha: c.cancha },
          }),
        ),
        ...cambios.map((c) => {
          const prev = metaPorId.get(c.id);
          return db.eventoPartido.create({
            data: {
              edicionId: ed.id,
              categoriaId: prev?.categoriaId ?? null,
              partidoId: c.id,
              tipo: "MOVIMIENTO_CANCHA",
              version: prev?.versionLlave ?? 1,
              usuarioId: sesion.id,
              usuario: sesion.usuario,
              motivo: "Asignación automática de cancha",
              valorAnterior: { cancha: prev?.cancha ?? null },
              valorNuevo: { cancha: c.cancha },
            },
          });
        }),
      ]);
      await registrar(sesion, "CANCHAS_AUTO_ASIGNAR", "Edicion", ed.id, {
        jornada: params.jornada ?? "TODAS",
        totalCanchas,
        asignados: cambios.length,
        sinCancha,
      });
    }

    invalidar(TAGS.partidos);
    if (cambios.length === 0 && sinCancha === 0) {
      return { ok: true, mensaje: "Todos los partidos ya tienen cancha asignada." };
    }
    return {
      ok: true,
      mensaje:
        sinCancha > 0
          ? `${cambios.length} partido(s) ubicados en cancha. ${sinCancha} quedaron sin cancha por límite de ${totalCanchas} canchas.`
          : `${cambios.length} partido(s) ubicados en cancha automáticamente.`,
    };
  });
}

/**
 * Permite a ADMIN y MESA_TECNICA editar jornada, hora, cancha y/o rivales de una serie
 * ya publicada SIN borrar sets ni alineaciones. Exige motivo y deja historial inmutable.
 */
export async function editarSeriePublicadaAction(
  entrada: EntradaEditarSeriePublicada,
): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const val = esquemaEditarSeriePublicada.safeParse(entrada);
    if (!val.success) {
      const errores: Record<string, string> = {};
      for (const i of val.error.issues) errores[i.path.join(".")] ??= i.message;
      return {
        ok: false,
        errores,
        mensaje: val.error.issues[0]?.message ?? "Revisa los datos del cambio.",
      };
    }
    const d = val.data;

    const p = await db.partido.findUnique({
      where: { id: d.partidoBaseId },
      select: {
        id: true,
        edicionId: true,
        categoriaId: true,
        serieId: true,
        jornada: true,
        hora: true,
        cancha: true,
        localId: true,
        visitanteId: true,
        versionLlave: true,
        estadoLlave: true,
        edicion: { select: { situacion: true } },
      },
    });
    if (!p) return { ok: false, mensaje: "La serie no existe." };
    if (!puedeEditarEdicion(sesion.rol, p.edicion.situacion)) {
      return { ok: false, mensaje: "La parada está finalizada: es solo lectura para Mesa técnica." };
    }
    if (p.estadoLlave !== "OFICIAL") {
      return { ok: false, mensaje: "Solo puedes editar con esta acción partidos ya publicados." };
    }

    const nuevoLocalId = d.localId !== null ? d.localId : p.localId;
    const nuevoVisitanteId = d.visitanteId !== null ? d.visitanteId : p.visitanteId;
    if (nuevoLocalId !== null && nuevoVisitanteId !== null && nuevoLocalId === nuevoVisitanteId) {
      return { ok: false, mensaje: "El equipo local y visitante no pueden ser el mismo." };
    }

    // Validar que los equipos nuevos pertenezcan a la misma edición y categoría.
    const idsValidar = [nuevoLocalId, nuevoVisitanteId].filter(
      (x): x is number => x !== null && (x !== p.localId && x !== p.visitanteId),
    );
    if (idsValidar.length > 0) {
      const validos = await db.equipo.findMany({
        where: { id: { in: idsValidar }, edicionId: p.edicionId, categoriaId: p.categoriaId },
        select: { id: true },
      });
      if (validos.length !== new Set(idsValidar).size) {
        return { ok: false, mensaje: "Los equipos deben pertenecer a la misma parada y categoría." };
      }
    }

    // Validar choque de cancha en el mismo bloque horario (jornada, hora).
    if (d.cancha && d.hora) {
      const choque = await db.partido.findFirst({
        where: {
          edicionId: p.edicionId,
          esVigente: true,
          estadoLlave: "OFICIAL",
          ordenEnSerie: 1,
          jornada: d.jornada,
          hora: d.hora,
          cancha: d.cancha,
          ...(p.serieId ? { NOT: { serieId: p.serieId } } : { NOT: { id: p.id } }),
        },
        select: { id: true },
      });
      if (choque) {
        return {
          ok: false,
          mensaje: `La Cancha ${d.cancha} ya está ocupada en la Jornada ${d.jornada} a las ${d.hora}.`,
        };
      }
    }

    const whereSerie = p.serieId
      ? { edicionId: p.edicionId, esVigente: true, serieId: p.serieId }
      : { id: p.id };

    const dataUpdate: Record<string, unknown> = {
      jornada: d.jornada,
      hora: d.hora,
      cancha: d.cancha,
    };
    if (d.localId !== null && d.localId !== p.localId) {
      dataUpdate.localId = d.localId;
      dataUpdate.reglaLocal = null;
    }
    if (d.visitanteId !== null && d.visitanteId !== p.visitanteId) {
      dataUpdate.visitanteId = d.visitanteId;
      dataUpdate.reglaVisitante = null;
    }

    const tipoEvento =
      d.jornada !== p.jornada || d.hora !== p.hora
        ? "ASIGNACION_HORARIO"
        : d.cancha !== p.cancha
          ? "MOVIMIENTO_CANCHA"
          : "CREACION_CRUCE";

    await db.$transaction(async (tx) => {
      // Actualiza únicamente metadatos de la serie: conserva todos los PartidoSet, PartidoJugador y resultados.
      await tx.partido.updateMany({
        where: whereSerie,
        data: dataUpdate,
      });

      await tx.eventoPartido.create({
        data: {
          edicionId: p.edicionId,
          categoriaId: p.categoriaId,
          partidoId: p.id,
          tipo: tipoEvento,
          version: p.versionLlave,
          usuarioId: sesion.id,
          usuario: sesion.usuario,
          motivo: d.motivo,
          valorAnterior: {
            jornada: p.jornada,
            hora: p.hora,
            cancha: p.cancha,
            localId: p.localId,
            visitanteId: p.visitanteId,
          },
          valorNuevo: {
            jornada: d.jornada,
            hora: d.hora,
            cancha: d.cancha,
            localId: nuevoLocalId,
            visitanteId: nuevoVisitanteId,
          },
        },
      });

      await registrar(
        sesion,
        "serie.editarPublicada",
        "Partido",
        p.id,
        {
          serieId: p.serieId,
          motivo: d.motivo,
          cambioHorario: d.jornada !== p.jornada || d.hora !== p.hora,
          cambioCancha: d.cancha !== p.cancha,
          cambioRival: nuevoLocalId !== p.localId || nuevoVisitanteId !== p.visitanteId,
        },
        tx,
      );
    });

    invalidar(TAGS.partidos, TAGS.edicion(p.edicionId), TAGS.tabla(p.edicionId));
    return { ok: true, mensaje: "Serie actualizada sin perder resultados ni alineaciones." };
  });
}
