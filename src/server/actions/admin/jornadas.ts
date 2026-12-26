"use server";

import { puedeEditar } from "@/lib/jornadas/reglas";
import type { TableroJornadas } from "@/lib/jornadas/tipos";
import type { Resultado } from "@/lib/resultado";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import {
  actualizarCanchasBloque,
  ajustarHorarioPostPublicacion,
  guardarBorradorJornadas,
  obtenerTableroJornadas,
  publicarJornadas,
} from "../../adapters/jornadas";
import { accion, invalidar } from "./base";

const ROLES = ["ADMIN", "MESA_TECNICA"] as const;

async function edicionEditable(edicionId: number) {
  const e = await db.edicion.findUnique({ where: { id: edicionId }, select: { situacion: true } });
  return e ? e.situacion !== "FINALIZADA" : false;
}

export async function guardarJornadas(edicionId: number, tablero: TableroJornadas): Promise<Resultado> {
  return accion(ROLES, async (sesion) => {
    const actual = await obtenerTableroJornadas(edicionId);
    if (!actual) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditar(actual, undefined, !(await edicionEditable(edicionId)))) {
      return { ok: false, mensaje: "Las jornadas ya no se pueden modificar." };
    }
    try {
      await guardarBorradorJornadas(edicionId, tablero, { id: sesion.id, usuario: sesion.usuario, rol: sesion.rol });
    } catch (e) {
      return { ok: false, mensaje: e instanceof Error ? e.message : "No se pudieron guardar las jornadas." };
    }
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: "Borrador guardado." };
  });
}

export async function publicarTablero(edicionId: number, tablero: TableroJornadas): Promise<Resultado> {
  return accion(ROLES, async (sesion) => {
    const actual = await obtenerTableroJornadas(edicionId);
    if (!actual) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditar(actual, undefined, !(await edicionEditable(edicionId)))) {
      return { ok: false, mensaje: "Las jornadas ya están publicadas." };
    }
    const actor = { id: sesion.id, usuario: sesion.usuario, rol: sesion.rol };
    try {
      await guardarBorradorJornadas(edicionId, tablero, actor);
      const { avisos } = await publicarJornadas(edicionId, actor);
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: "Jornadas publicadas.", avisos } as Resultado;
    } catch (e) {
      return { ok: false, mensaje: e instanceof Error ? e.message : "No se pudieron publicar las jornadas." };
    }
  });
}

export async function ajustarHorarioPostPublicacionAction(params: {
  partidoId: number;
  bloqueHorarioId: number | null;
  cancha: string | null;
  motivo: string;
}): Promise<Resultado> {
  return accion(["ADMIN"] as const, async (sesion) => {
    try {
      await ajustarHorarioPostPublicacion({
        ...params,
        actor: { id: sesion.id, usuario: sesion.usuario, rol: sesion.rol },
      });
    } catch (e) {
      return { ok: false, mensaje: e instanceof Error ? e.message : "No se pudo ajustar el horario." };
    }
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: "Horario actualizado." };
  });
}

export async function actualizarCanchasBloqueAction(params: {
  bloqueHorarioId: number;
  nuevasCanchas: number;
}): Promise<Resultado> {
  return accion(ROLES, async (sesion) => {
    try {
      const { desubicados } = await actualizarCanchasBloque({
        ...params,
        actor: { id: sesion.id, usuario: sesion.usuario, rol: sesion.rol },
      });
      invalidar(TAGS.partidos);
      return {
        ok: true,
        mensaje:
          desubicados > 0
            ? `Canchas actualizadas. ${desubicados} partido(s) pasaron a «por ubicar».`
            : "Canchas actualizadas.",
      };
    } catch (e) {
      return { ok: false, mensaje: e instanceof Error ? e.message : "No se pudieron actualizar las canchas." };
    }
  });
}
