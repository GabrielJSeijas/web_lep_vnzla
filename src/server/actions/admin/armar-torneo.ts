"use server";

import type { GuardarArmadoInput } from "@/lib/jornadas/armar-torneo-tipos";
import type { Resultado } from "@/lib/resultado";
import { TAGS } from "@/lib/tags";
import {
  guardarBorradorArmadoTorneo,
  publicarArmadoTorneo,
} from "../../adapters/armar-torneo";
import { db } from "../../db";
import { accion, invalidar } from "./base";

const SOLO_ADMIN = ["ADMIN"] as const;
const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

export async function guardarBorradorArmadoAction(
  edicionId: number,
  input: GuardarArmadoInput,
): Promise<Resultado> {
  return accion(SOLO_ADMIN, async (sesion) => {
    try {
      await guardarBorradorArmadoTorneo(edicionId, input, {
        id: sesion.id,
        usuario: sesion.usuario,
        rol: sesion.rol,
      });
    } catch (e) {
      return {
        ok: false,
        mensaje: e instanceof Error ? e.message : "No se pudo guardar el borrador.",
      };
    }
    invalidar(TAGS.partidos, TAGS.tabla(edicionId), TAGS.edicion(edicionId));
    return { ok: true, mensaje: "Borrador guardado." };
  });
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
  return accion(PANEL, async () => {
    const p = await db.partido.findUnique({
      where: { id: params.partidoId },
      select: { id: true, edicionId: true, estadoLlave: true, edicion: { select: { situacion: true } } },
    });
    if (!p) return { ok: false, mensaje: "El partido no existe." };
    if (p.edicion.situacion === "FINALIZADA") {
      return { ok: false, mensaje: "La parada está finalizada." };
    }
    if (p.estadoLlave !== "OFICIAL") {
      return { ok: false, mensaje: "Solo se asignan canchas a partidos publicados." };
    }
    const canchaLimpia = params.cancha?.trim() ? params.cancha.trim().slice(0, 20) : null;
    await db.partido.update({
      where: { id: p.id },
      data: { cancha: canchaLimpia },
    });
    invalidar(TAGS.partidos);
    return {
      ok: true,
      mensaje: canchaLimpia ? `Cancha ${canchaLimpia} asignada.` : "Cancha liberada.",
    };
  });
}
