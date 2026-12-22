import "server-only";
import { db } from "../db";
import { registrarEventoPartido } from "./eventos";
import type { ActorEvento } from "./grupos";

export type OcupacionPartido = {
  id: number;
  serieId?: string | null;
  bloqueHorarioId: number | null;
  cancha: string | null;
  localId: number;
  visitanteId: number;
  esVigente: boolean;
};

/** Suma `(ordenEnSerie - 1) * duracionPartidoMin` a una hora `HH:MM`. */
export function calcularHorasSerie(
  horaInicio: string,
  duracionPartidoMin = 70,
  ordenEnSerie = 1,
): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(horaInicio.trim());
  if (!m) return horaInicio;
  const baseMin = Number(m[1]) * 60 + Number(m[2]);
  const totalMin = baseMin + Math.max(0, ordenEnSerie - 1) * duracionPartidoMin;
  const hh = Math.floor(totalMin / 60) % 24;
  const mm = totalMin % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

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
  partido: { id: number; serieId?: string | null; localId: number; visitanteId: number },
  bloqueHorarioId: number,
  cancha: string,
  otros: OcupacionPartido[],
): ConflictoHorario | null {
  const canchaNorm = cancha.trim().toLowerCase();

  for (const o of otros) {
    if (!o.esVigente || o.id === partido.id) continue;
    if (partido.serieId && o.serieId && o.serieId === partido.serieId) continue;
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

/** Alias explícito para detección de choques a nivel de serie completa (ignora duelos hermanos). */
export const detectarConflictoSerie = detectarConflictoHorario;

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

export type SeriePlanificable = {
  serieId: string;
  jornada: number;
  localId: number;
  visitanteId: number;
  duelos: { id: number; ordenEnSerie: number }[];
};

export type AsignacionSeriePlanificada = {
  serieId: string;
  bloqueHorarioId: number;
  cancha: string;
  duelos: { partidoId: number; hora: string }[];
};

/**
 * Planifica series completas de 3 duelos sobre bloques horarios y canchas,
 * garantizando que D1/D2/D3 compartan `(bloqueHorarioId, cancha)` con horas escalonadas.
 */
export function planificarAsignacionSeries(
  series: SeriePlanificable[],
  bloques: BloquePlanificable[],
  canchas: string[],
  ocupacionesIniciales: OcupacionPartido[] = [],
  meta?: { horasPorBloque?: Map<number, string>; duracionPartidoMin?: number },
): { asignaciones: AsignacionSeriePlanificada[]; sinAsignar: string[] } {
  const ocupaciones: OcupacionPartido[] = [...ocupacionesIniciales];
  const asignaciones: AsignacionSeriePlanificada[] = [];
  const sinAsignar: string[] = [];
  const duracion = meta?.duracionPartidoMin ?? 70;

  const bloquesOrdenados = [...bloques].sort(
    (a, b) => a.jornada - b.jornada || a.orden - b.orden || a.id - b.id,
  );
  const seriesOrdenadas = [...series].sort(
    (a, b) => a.jornada - b.jornada || a.serieId.localeCompare(b.serieId),
  );

  for (const s of seriesOrdenadas) {
    let asignada = false;
    const candidatos = bloquesOrdenados.filter((b) => b.jornada === s.jornada);
    const idRep = s.duelos[0]?.id ?? -1;

    for (const bloque of candidatos) {
      // Cuenta series distintas ya ubicadas en el bloque (si no hay serieId, cuenta partidos).
      const clavesUsadas = new Set(
        ocupaciones
          .filter((o) => o.esVigente && o.bloqueHorarioId === bloque.id)
          .map((o) => o.serieId ?? `p:${o.id}`),
      );
      if (clavesUsadas.size >= bloque.partidosPorBloque) continue;

      for (const cancha of canchas) {
        const conflicto = detectarConflictoSerie(
          { id: idRep, serieId: s.serieId, localId: s.localId, visitanteId: s.visitanteId },
          bloque.id,
          cancha,
          ocupaciones,
        );
        if (!conflicto) {
          const horaBase = meta?.horasPorBloque?.get(bloque.id) ?? "10:30";
          const duelosAsignados = [...s.duelos]
            .sort((a, b) => a.ordenEnSerie - b.ordenEnSerie)
            .map((d) => ({
              partidoId: d.id,
              hora: calcularHorasSerie(horaBase, duracion, d.ordenEnSerie),
            }));
          asignaciones.push({
            serieId: s.serieId,
            bloqueHorarioId: bloque.id,
            cancha,
            duelos: duelosAsignados,
          });
          for (const d of s.duelos) {
            ocupaciones.push({
              id: d.id,
              serieId: s.serieId,
              bloqueHorarioId: bloque.id,
              cancha,
              localId: s.localId,
              visitanteId: s.visitanteId,
              esVigente: true,
            });
          }
          asignada = true;
          break;
        }
      }
      if (asignada) break;
    }

    if (!asignada) sinAsignar.push(s.serieId);
  }

  return { asignaciones, sinAsignar };
}

/**
 * Asigna o desasigna una serie completa (o un partido suelto si `serieId` es null)
 * a un bloque horario y cancha dentro de una transacción atómica:
 * - Desasignación: `bloqueHorarioId: null, cancha: null` limpia ubicación y `estadoConflicto`.
 * - Solapamiento tolerado: con `permitirConflictoPendiente: true` guarda `CONFLICTO_PENDIENTE`
 *   sin exigir motivo inmediato.
 * - Excepción confirmada: con `permitirExcepcion: true` y `motivo` obligatorio guarda
 *   `EXCEPCION_CONFIRMADA` y emite el ticket `EXCEPCION_CONFLICTO`.
 */
export async function asignarBloqueYCancha(params: {
  partidoId: number;
  bloqueHorarioId: number | null;
  cancha: string | null;
  actor: ActorEvento;
  permitirExcepcion?: boolean;
  permitirConflictoPendiente?: boolean;
  duracionPartidoMin?: number;
  motivo?: string;
}) {
  const desasignar = params.bloqueHorarioId === null || params.cancha === null;
  const canchaLimpia = params.cancha?.trim() ?? "";
  if (!desasignar && !canchaLimpia) {
    return { ok: false as const, error: "La cancha es obligatoria." };
  }

  return db.$transaction(async (tx) => {
    const partido = await tx.partido.findUnique({
      where: { id: params.partidoId },
      select: {
        id: true,
        edicionId: true,
        categoriaId: true,
        serieId: true,
        ordenEnSerie: true,
        localId: true,
        visitanteId: true,
        bloqueHorarioId: true,
        cancha: true,
        fecha: true,
        hora: true,
        estadoConflicto: true,
        versionLlave: true,
        esVigente: true,
      },
    });

    if (!partido || !partido.esVigente) {
      return { ok: false as const, error: "El partido no existe o no está vigente." };
    }

    const hermanos = partido.serieId
      ? await tx.partido.findMany({
          where: {
            edicionId: partido.edicionId,
            categoriaId: partido.categoriaId,
            serieId: partido.serieId,
            esVigente: true,
          },
          select: { id: true, ordenEnSerie: true },
        })
      : [{ id: partido.id, ordenEnSerie: partido.ordenEnSerie }];
    const idsSerie = hermanos.map((h) => h.id);

    if (desasignar) {
      await tx.partido.updateMany({
        where: { id: { in: idsSerie } },
        data: {
          bloqueHorarioId: null,
          cancha: null,
          fecha: null,
          hora: null,
          estadoConflicto: null,
        },
      });

      const actualizado = await tx.partido.findUnique({ where: { id: partido.id } });
      await registrarEventoPartido(tx, {
        edicionId: partido.edicionId,
        categoriaId: partido.categoriaId,
        partidoId: partido.id,
        tipo: "MOVIMIENTO_CANCHA",
        version: partido.versionLlave,
        usuarioId: params.actor.id ?? null,
        usuario: params.actor.usuario,
        motivo: params.motivo?.trim() || "Serie devuelta a bandeja sin ubicar",
        valorAnterior: {
          bloqueHorarioId: partido.bloqueHorarioId,
          cancha: partido.cancha,
          hora: partido.hora,
          estadoConflicto: partido.estadoConflicto,
        },
        valorNuevo: {
          bloqueHorarioId: null,
          cancha: null,
          hora: null,
          estadoConflicto: null,
          serieId: partido.serieId,
        },
      });

      return {
        ok: true as const,
        partido: actualizado,
        tipoEvento: "MOVIMIENTO_CANCHA" as const,
        conflicto: null,
        estadoConflicto: null,
      };
    }

    const bloque = await tx.bloqueHorario.findUnique({
      where: { id: params.bloqueHorarioId! },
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
        id: { notIn: idsSerie },
      },
      select: {
        id: true,
        serieId: true,
        bloqueHorarioId: true,
        cancha: true,
        localId: true,
        visitanteId: true,
        esVigente: true,
      },
    });

    const otrosCompletos = otros.filter(
      (o): o is typeof o & { localId: number; visitanteId: number } => o.localId !== null && o.visitanteId !== null,
    );
    const conflicto =
      partido.localId !== null && partido.visitanteId !== null
        ? detectarConflictoSerie(
            { ...partido, localId: partido.localId, visitanteId: partido.visitanteId },
            bloque.id,
            canchaLimpia,
            otrosCompletos,
          )
        : null;
    const motivoLimpio = params.motivo?.trim() ?? "";

    let estadoConflictoNuevo: "CONFLICTO_PENDIENTE" | "EXCEPCION_CONFIRMADA" | null = null;

    if (conflicto) {
      if (params.permitirExcepcion) {
        if (!motivoLimpio) {
          return {
            ok: false as const,
            error: "Para autorizar una excepción de conflicto debes indicar un motivo obligatorio.",
            conflicto,
          };
        }
        estadoConflictoNuevo = "EXCEPCION_CONFIRMADA";
      } else if (params.permitirConflictoPendiente) {
        estadoConflictoNuevo = "CONFLICTO_PENDIENTE";
      } else {
        return { ok: false as const, error: conflicto.mensaje, conflicto };
      }
    }

    const yaTeniaHorario = partido.bloqueHorarioId !== null || partido.cancha !== null;
    const tipoEvento =
      estadoConflictoNuevo === "EXCEPCION_CONFIRMADA"
        ? "EXCEPCION_CONFLICTO"
        : yaTeniaHorario
          ? "MOVIMIENTO_CANCHA"
          : "ASIGNACION_HORARIO";

    const duracion = params.duracionPartidoMin ?? 70;
    for (const h of hermanos) {
      await tx.partido.update({
        where: { id: h.id },
        data: {
          bloqueHorarioId: bloque.id,
          cancha: canchaLimpia,
          fecha: bloque.fecha,
          hora: calcularHorasSerie(bloque.horaInicio, duracion, h.ordenEnSerie),
          estadoConflicto: estadoConflictoNuevo,
        },
      });
    }

    const actualizado = await tx.partido.findUnique({ where: { id: partido.id } });

    await registrarEventoPartido(tx, {
      edicionId: partido.edicionId,
      categoriaId: partido.categoriaId,
      partidoId: partido.id,
      tipo: tipoEvento,
      version: partido.versionLlave,
      usuarioId: params.actor.id ?? null,
      usuario: params.actor.usuario,
      motivo:
        motivoLimpio ||
        (estadoConflictoNuevo === "CONFLICTO_PENDIENTE"
          ? "Ubicación con solapamiento pendiente de confirmación"
          : yaTeniaHorario
            ? "Reasignación de cancha/bloque"
            : "Asignación inicial de horario"),
      valorAnterior: {
        bloqueHorarioId: partido.bloqueHorarioId,
        cancha: partido.cancha,
        hora: partido.hora,
        estadoConflicto: partido.estadoConflicto,
      },
      valorNuevo: {
        bloqueHorarioId: bloque.id,
        cancha: canchaLimpia,
        hora: bloque.horaInicio,
        serieId: partido.serieId,
        estadoConflicto: estadoConflictoNuevo,
        ...(conflicto ? { conflicto: conflicto.tipo } : {}),
      },
    });

    return {
      ok: true as const,
      partido: actualizado,
      tipoEvento,
      conflicto,
      estadoConflicto: estadoConflictoNuevo,
    };
  });
}
