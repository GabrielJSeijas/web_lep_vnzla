"use server";

import type { RondaEliminatoria, SituacionEdicion } from "@prisma/client";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { asignarBloqueYCancha } from "../../services/bloques-horarios";
import { puedeEditarEdicion, puedeTransicionarFaseEdicion } from "../../services/ediciones-fase";
import {
  archivarBorradorEliminatoria,
  evaluarEdicionResultadoDAG,
  generarBorradorEliminatoria,
  reabrirLlaveEliminatoria,
  restaurarVersionLlave,
} from "../../services/eliminatorias";
import { registrarEventoPartido } from "../../services/eventos";
import { generarBorradorGrupos, publicarGrupos } from "../../services/grupos";
import { validarMarcador, type SetMarcador } from "../../services/marcador";
import { accion, invalidar } from "./base";

const ROLES_OPERATIVOS = ["ADMIN", "MESA_TECNICA"] as const;

/**
 * Transiciona `Edicion.situacion` según la matriz estricta por rol (DEC-08):
 * - Fase 1 -> Fase 2: solo ADMIN.
 * - Fase 2 -> Fase 3: ADMIN o MESA_TECNICA.
 * - Salir de FINALIZADA: solo ADMIN.
 */
export async function cambiarFaseEdicion(params: {
  edicionId: number;
  hacia: SituacionEdicion;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const edicion = await db.edicion.findUnique({
      where: { id: params.edicionId },
      select: { id: true, situacion: true },
    });
    if (!edicion) return { ok: false, mensaje: "La edición no existe." };

    const permitida = puedeTransicionarFaseEdicion(sesion.rol, edicion.situacion, params.hacia);
    if (!permitida.ok) return { ok: false, mensaje: permitida.error };

    await db.$transaction(async (tx) => {
      await tx.edicion.update({
        where: { id: edicion.id },
        data: { situacion: params.hacia },
      });

      await registrarEventoPartido(tx, {
        edicionId: edicion.id,
        partidoId: null,
        tipo: "CAMBIO_FASE_EDICION",
        usuarioId: sesion.id,
        usuario: sesion.usuario,
        motivo: params.motivo?.trim() || `Transición ${edicion.situacion} → ${params.hacia}`,
        valorAnterior: { situacion: edicion.situacion },
        valorNuevo: { situacion: params.hacia },
      });
    });

    invalidar(TAGS.ediciones, TAGS.partidos, TAGS.tabla(edicion.id), TAGS.portada);
    return { ok: true, mensaje: `Edición actualizada a ${params.hacia}.` };
  });
}

/**
 * Guarda o corrige el marcador de un partido (RF-04 / RF-07 / DEC-05 / DEC-08).
 * Bloquea edición si la edición está en `FINALIZADA` para `MESA_TECNICA` y exige
 * reapertura explícita si cambia el ganador en una llave con partido hijo ya jugado.
 */
export async function guardarMarcador(params: {
  partidoId: number;
  sets?: SetMarcador[];
  wo?: boolean;
  ganadorId?: number | null;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const partido = await db.partido.findUnique({
      where: { id: params.partidoId },
      include: {
        edicion: { select: { id: true, situacion: true } },
        sets: { orderBy: { numero: "asc" } },
        siguientePartido: { select: { id: true, situacion: true } },
      },
    });

    if (!partido || !partido.esVigente) {
      return { ok: false, mensaje: "El partido no existe o no está vigente." };
    }

    if (!puedeEditarEdicion(sesion.rol, partido.edicion.situacion)) {
      return {
        ok: false,
        mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica.",
      };
    }

    let nuevoGanadorId: number | null = null;
    let nuevaSituacion: "JUGADO" | "WO" = "JUGADO";
    let setsAGuardar: SetMarcador[] = [];

    if (params.wo) {
      if (params.ganadorId !== partido.localId && params.ganadorId !== partido.visitanteId) {
        return { ok: false, mensaje: "Para un W.O. debes indicar el equipo ganador." };
      }
      nuevoGanadorId = params.ganadorId;
      nuevaSituacion = "WO";
    } else {
      const sets = params.sets ?? [];
      const validacion = validarMarcador(sets);
      if (!validacion.ok) return { ok: false, mensaje: validacion.error };
      nuevoGanadorId = validacion.ganador === "local" ? partido.localId : partido.visitanteId;
      setsAGuardar = sets;
    }

    const decisionDAG = evaluarEdicionResultadoDAG({
      ganadorAnteriorId: partido.ganadorId,
      ganadorNuevoId: nuevoGanadorId,
      hijo: partido.siguientePartido,
    });
    if (decisionDAG.accion === "EXIGIR_REAPERTURA") {
      return { ok: false, mensaje: decisionDAG.razon };
    }

    const esCorreccion = partido.situacion === "JUGADO" || partido.situacion === "WO";
    const tipoEvento = esCorreccion ? "CORRECCION_RESULTADO" : "CARGA_RESULTADO";

    await db.$transaction(async (tx) => {
      await tx.partidoSet.deleteMany({ where: { partidoId: partido.id } });
      if (setsAGuardar.length > 0) {
        await tx.partidoSet.createMany({
          data: setsAGuardar.map((s, idx) => ({
            partidoId: partido.id,
            numero: idx + 1,
            juegosLocal: s.local,
            juegosVisitante: s.visitante,
            superTiebreak: idx === 2,
          })),
        });
      }

      await tx.partido.update({
        where: { id: partido.id },
        data: {
          situacion: nuevaSituacion,
          ganadorId: nuevoGanadorId,
        },
      });

      await registrarEventoPartido(tx, {
        edicionId: partido.edicionId,
        partidoId: partido.id,
        tipo: tipoEvento,
        version: partido.versionLlave,
        usuarioId: sesion.id,
        usuario: sesion.usuario,
        motivo: params.motivo?.trim() || (esCorreccion ? "Corrección de resultado" : "Carga de resultado"),
        valorAnterior: {
          situacion: partido.situacion,
          ganadorId: partido.ganadorId,
          sets: partido.sets.map((s) => ({ local: s.juegosLocal, visitante: s.juegosVisitante })),
        },
        valorNuevo: {
          situacion: nuevaSituacion,
          ganadorId: nuevoGanadorId,
          sets: setsAGuardar,
        },
      });
    });

    invalidar(TAGS.partidos, TAGS.tabla(partido.edicionId));
    return {
      ok: true,
      mensaje: esCorreccion ? "Resultado corregido y ticket registrado." : "Resultado guardado.",
    };
  });
}

export async function generarBorradorGruposAction(params: {
  edicionId: number;
  categoriaId: number;
  equipoIds: number[];
  jornadas: number;
}) {
  return accion(ROLES_OPERATIVOS, async () => {
    const res = await generarBorradorGrupos(params);
    if (res.creados === 0) {
      return { ok: false, mensaje: "No se generaron cruces (verifica equipos y jornadas)." };
    }
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: `Se crearon ${res.creados} cruces en borrador.` };
  });
}

export async function publicarGruposAction(params: {
  edicionId: number;
  categoriaId: number;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const res = await publicarGrupos({
      edicionId: params.edicionId,
      categoriaId: params.categoriaId,
      actor: { id: sesion.id, usuario: sesion.usuario },
      motivo: params.motivo,
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos, TAGS.tabla(params.edicionId));
    return { ok: true, mensaje: `Se publicaron ${res.publicados} cruces de fase de grupos.` };
  });
}

export async function asignarBloqueYCanchaAction(params: {
  partidoId: number;
  bloqueHorarioId: number;
  cancha: string;
  permitirExcepcion?: boolean;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const res = await asignarBloqueYCancha({
      ...params,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: "Bloque horario y cancha asignados." };
  });
}

export async function generarBorradorEliminatoriaAction(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
  rankingEquipoIds: number[];
  llavesPersonalizadas?: { localId: number; visitanteId: number }[];
  jornada?: number;
}) {
  return accion(ROLES_OPERATIVOS, async () => {
    const res = await generarBorradorEliminatoria(params);
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: `Borrador de ${params.ronda} creado (${res.partidos.length} partidos).` };
  });
}

export async function archivarBorradorEliminatoriaAction(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
}) {
  return accion(ROLES_OPERATIVOS, async () => {
    const res = await archivarBorradorEliminatoria(params);
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: `Se archivaron ${res.archivados} partidos en borrador.` };
  });
}

export async function reabrirLlaveEliminatoriaAction(params: {
  partidoId: number;
  motivo: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const res = await reabrirLlaveEliminatoria({
      partidoId: params.partidoId,
      motivo: params.motivo,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos, TAGS.tabla(res.partidos[0]?.edicionId ?? 0));
    return {
      ok: true,
      mensaje: `Llave reabierta (versión ${res.nuevaVersion}, ${res.archivados} partidos archivados).`,
    };
  });
}

export async function restaurarVersionLlaveAction(params: {
  edicionId: number;
  categoriaId: number;
  versionDestino: number;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const res = await restaurarVersionLlave({
      ...params,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos, TAGS.tabla(params.edicionId));
    return { ok: true, mensaje: `Versión ${res.version} restaurada (${res.restaurados} partidos).` };
  });
}
