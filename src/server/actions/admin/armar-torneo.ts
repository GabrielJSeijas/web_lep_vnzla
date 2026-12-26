"use server";

import type { GuardarArmadoInput } from "@/lib/jornadas/armar-torneo-tipos";
import type { Resultado } from "@/lib/resultado";
import { TAGS } from "@/lib/tags";
import {
  guardarBorradorArmadoTorneo,
  publicarArmadoTorneo,
} from "../../adapters/armar-torneo";
import { accion, invalidar } from "./base";

const SOLO_ADMIN = ["ADMIN"] as const;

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
