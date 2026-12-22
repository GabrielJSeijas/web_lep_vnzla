"use server";

import { puedeEditar } from "@/lib/jornadas/reglas";
import type { TableroJornadas } from "@/lib/jornadas/tipos";
import type { Resultado } from "@/lib/resultado";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { guardarBorradorJornadas, obtenerTableroJornadas, publicarJornadas } from "../../adapters/jornadas";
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
      await publicarJornadas(edicionId, actor);
    } catch (e) {
      return { ok: false, mensaje: e instanceof Error ? e.message : "No se pudieron publicar las jornadas." };
    }
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: "Jornadas publicadas." };
  });
}
