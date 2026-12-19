import "server-only";
import { db } from "../db";
import { registrarEventoPartido } from "./eventos";
import type { ActorEvento } from "./grupos";

export type OcupacionPartido = {
  id: number;
  bloqueHorarioId: number | null;
  cancha: string | null;
  localId: number;
  visitanteId: number;
  esVigente: boolean;
};

export type TipoConflictoHorario = "CANCHA_OCUPADA" | "EQUIPO_OCUPADO";

export type ConflictoHorario = {
  tipo: TipoConflictoHorario;
  partidoConflictoId: number;
  mensaje: string;
};

/**
 * Valida de forma pura si asignar `partido` a `(bloqueHorarioId, cancha)` genera
 * algún choque contra `otros` partidos vigentes.
 */
export function detectarConflictoHorario(
  partido: { id: number; localId: number; visitanteId: number },
  bloqueHorarioId: number,
  cancha: string,
  otros: OcupacionPartido[],
): ConflictoHorario | null {
  const canchaNorm = cancha.trim().toLowerCase();

  for (const o of otros) {
    if (!o.esVigente || o.id === partido.id) continue;
    if (o.bloqueHorarioId !== bloqueHorarioId) continue;

    if ((o.cancha ?? "").trim().toLowerCase() === canchaNorm) {
      return {
        tipo: "CANCHA_OCUPADA",
        partidoConflictoId: o.id,
        mensaje: `La cancha "${cancha}" ya está ocupada en ese bloque por el partido #${o.id}.`,
      };
    }

    const equiposCandidato = new Set([partido.localId, partido.visitanteId]);
    if (equiposCandidato.has(o.localId) || equiposCandidato.has(o.visitanteId)) {
      return {
        tipo: "EQUIPO_OCUPADO",
        partidoConflictoId: o.id,
        mensaje: `Uno de los equipos ya tiene el partido #${o.id} asignado en ese mismo bloque horario.`,
      };
    }
  }

  return null;
}

export type BloquePlanificable = {
  id: number;
  jornada: number;
  partidosPorBloque: number;
  orden: number;
};

export type AsignacionPlanificada = {
  partidoId: number;
  bloqueHorarioId: number;
  cancha: string;
};

/**
 * Motor puro de asignación automática de partidos sobre `BloqueHorario` y canchas
 * disponibles, respetando `cancha + bloque` y `equipo + bloque`.
 */
export function planificarAsignacionBloques(
  partidos: { id: number; jornada: number; localId: number; visitanteId: number }[],
  bloques: BloquePlanificable[],
  canchas: string[],
  ocupacionesIniciales: OcupacionPartido[] = [],
): { asignaciones: AsignacionPlanificada[]; sinAsignar: number[] } {
  const ocupaciones: OcupacionPartido[] = [...ocupacionesIniciales];
  const asignaciones: AsignacionPlanificada[] = [];
  const sinAsignar: number[] = [];

  const bloquesOrdenados = [...bloques].sort(
    (a, b) => a.jornada - b.jornada || a.orden - b.orden || a.id - b.id,
  );
  const partidosOrdenados = [...partidos].sort((a, b) => a.jornada - b.jornada || a.id - b.id);

  for (const p of partidosOrdenados) {
    let asignado = false;
    const candidatos = bloquesOrdenados.filter((b) => b.jornada === p.jornada);

    for (const bloque of candidatos) {
      const usadosEnBloque = ocupaciones.filter(
        (o) => o.esVigente && o.bloqueHorarioId === bloque.id,
      ).length;
      if (usadosEnBloque >= bloque.partidosPorBloque) continue;

      for (const cancha of canchas) {
        const conflicto = detectarConflictoHorario(p, bloque.id, cancha, ocupaciones);
        if (!conflicto) {
          asignaciones.push({ partidoId: p.id, bloqueHorarioId: bloque.id, cancha });
          ocupaciones.push({
            id: p.id,
            bloqueHorarioId: bloque.id,
            cancha,
            localId: p.localId,
            visitanteId: p.visitanteId,
            esVigente: true,
          });
          asignado = true;
          break;
        }
      }
      if (asignado) break;
    }

    if (!asignado) sinAsignar.push(p.id);
  }

  return { asignaciones, sinAsignar };
}

/**
 * Asigna un partido a un bloque horario y cancha dentro de una transacción atómica.
 * Si existe choque, solo lo permite si `permitirExcepcion = true` y se provee `motivo`
 * obligatorio, registrando el ticket `EXCEPCION_CONFLICTO`.
 */
export async function asignarBloqueYCancha(params: {
  partidoId: number;
  bloqueHorarioId: number;
  cancha: string;
  actor: ActorEvento;
  permitirExcepcion?: boolean;
  motivo?: string;
}) {
  const canchaLimpia = params.cancha.trim();
  if (!canchaLimpia) {
    return { ok: false as const, error: "La cancha es obligatoria." };
  }

  return db.$transaction(async (tx) => {
    const partido = await tx.partido.findUnique({
      where: { id: params.partidoId },
      select: {
        id: true,
        edicionId: true,
        localId: true,
        visitanteId: true,
        bloqueHorarioId: true,
        cancha: true,
        fecha: true,
        hora: true,
        versionLlave: true,
        esVigente: true,
      },
    });

    if (!partido || !partido.esVigente) {
      return { ok: false as const, error: "El partido no existe o no está vigente." };
    }

    const bloque = await tx.bloqueHorario.findUnique({
      where: { id: params.bloqueHorarioId },
      select: { id: true, edicionId: true, fecha: true, horaInicio: true, horaFin: true },
    });

    if (!bloque || bloque.edicionId !== partido.edicionId) {
      return { ok: false as const, error: "El bloque horario no pertenece a esta edición." };
    }

    const otros = await tx.partido.findMany({
      where: {
        edicionId: partido.edicionId,
        bloqueHorarioId: bloque.id,
        esVigente: true,
        id: { not: partido.id },
      },
      select: {
        id: true,
        bloqueHorarioId: true,
        cancha: true,
        localId: true,
        visitanteId: true,
        esVigente: true,
      },
    });

    const conflicto = detectarConflictoHorario(partido, bloque.id, canchaLimpia, otros);
    const motivoLimpio = params.motivo?.trim() ?? "";

    if (conflicto) {
      if (!params.permitirExcepcion) {
        return { ok: false as const, error: conflicto.mensaje, conflicto };
      }
      if (!motivoLimpio) {
        return {
          ok: false as const,
          error: "Para autorizar una excepción de conflicto debes indicar un motivo obligatorio.",
          conflicto,
        };
      }
    }

    const yaTeniaHorario = partido.bloqueHorarioId !== null || partido.cancha !== null;
    const tipoEvento = conflicto
      ? "EXCEPCION_CONFLICTO"
      : yaTeniaHorario
        ? "MOVIMIENTO_CANCHA"
        : "ASIGNACION_HORARIO";

    const actualizado = await tx.partido.update({
      where: { id: partido.id },
      data: {
        bloqueHorarioId: bloque.id,
        cancha: canchaLimpia,
        fecha: bloque.fecha,
        hora: bloque.horaInicio,
      },
    });

    await registrarEventoPartido(tx, {
      edicionId: partido.edicionId,
      partidoId: partido.id,
      tipo: tipoEvento,
      version: partido.versionLlave,
      usuarioId: params.actor.id ?? null,
      usuario: params.actor.usuario,
      motivo: motivoLimpio || (yaTeniaHorario ? "Reasignación de cancha/bloque" : "Asignación inicial de horario"),
      valorAnterior: {
        bloqueHorarioId: partido.bloqueHorarioId,
        cancha: partido.cancha,
        hora: partido.hora,
      },
      valorNuevo: {
        bloqueHorarioId: bloque.id,
        cancha: canchaLimpia,
        hora: bloque.horaInicio,
        ...(conflicto ? { conflicto: conflicto.tipo } : {}),
      },
    });

    return { ok: true as const, partido: actualizado, tipoEvento, conflicto };
  });
}
