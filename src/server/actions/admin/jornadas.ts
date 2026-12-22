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
  return accion(ROLES, async () => {
    const actual = await obtenerTableroJornadas(edicionId);
    if (!actual) return { ok: false, mensaje: "Jornadas aún no está disponible." };
    if (!puedeEditar(actual, undefined, !(await edicionEditable(edicionId)))) {
      return { ok: false, mensaje: "Las jornadas ya no se pueden modificar." };
    }
    await guardarBorradorJornadas(edicionId, tablero);
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: "Borrador guardado." };
  });
}

export async function publicarTablero(edicionId: number, tablero: TableroJornadas): Promise<Resultado> {
  return accion(ROLES, async () => {
    const actual = await obtenerTableroJornadas(edicionId);
    if (!actual) return { ok: false, mensaje: "Jornadas aún no está disponible." };
    if (!puedeEditar(actual, undefined, !(await edicionEditable(edicionId)))) {
      return { ok: false, mensaje: "Las jornadas ya están publicadas." };
    }
    await guardarBorradorJornadas(edicionId, tablero); // se publica exactamente lo que se ve
    await publicarJornadas(edicionId);
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: "Jornadas publicadas." };
  });
}
