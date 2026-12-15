"use server";

import "server-only";
import { TAGS } from "@/lib/tags";
import type { Resultado } from "@/lib/resultado";
import { esquemaUsuario } from "@/lib/schemas";
import { db } from "../../db";
import { hashearClave } from "../../auth/login";
import { registrar } from "../../services/auditoria";
import { accion, formAObjeto, invalidar, MENSAJE_GUARDADO, validar } from "./base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

function tagsDeEquipo(edicionId: number) {
  return [TAGS.ediciones, TAGS.empresas, TAGS.portada, TAGS.partidos, TAGS.edicion(edicionId), TAGS.tabla(edicionId)];
}

export async function editarEquipo(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const equipo = await db.equipo.findUnique({ where: { id }, select: { edicionId: true, categoriaId: true, empresaId: true } });
    if (!equipo) return { ok: false, mensaje: "No encontramos ese equipo." };

    const sufijo = String(fd.get("sufijo") ?? "").trim().toUpperCase();
    if (!/^[A-H]?$/.test(sufijo)) return { ok: false, errores: { sufijo: "Usa una letra de la A a la H, o déjalo en blanco" } };
    const pos = String(fd.get("posicionFinal") ?? "");
    const posicionFinal = pos ? Number(pos) : null;
    if (posicionFinal !== null && ![1, 2, 3].includes(posicionFinal)) {
      return { ok: false, errores: { posicionFinal: "Solo 1, 2 o 3" } };
    }
    const choque = await db.equipo.findFirst({
      where: { edicionId: equipo.edicionId, categoriaId: equipo.categoriaId, empresaId: equipo.empresaId, sufijo, NOT: { id } },
      select: { id: true },
    });
    if (choque) return { ok: false, errores: { sufijo: "Esa empresa ya tiene un equipo con esa letra en la categoría" } };

    await db.equipo.update({
      where: { id },
      data: { sufijo, capitan: String(fd.get("capitan") ?? "").trim() || null, posicionFinal },
    });
    await registrar(sesion, "equipo.editar", "Equipo", id);
    invalidar(...tagsDeEquipo(equipo.edicionId));
    return MENSAJE_GUARDADO;
  });
}

/** Retirar: los partidos que no se han jugado quedan anulados (nunca se borran). */
export async function retirarEquipo(id: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const equipo = await db.equipo.findUnique({ where: { id }, select: { edicionId: true, situacion: true } });
    if (!equipo) return { ok: false, mensaje: "No encontramos ese equipo." };
    if (equipo.situacion === "RETIRADO") return { ok: true, mensaje: "Ya estaba retirado." };

    const anulados = await db.$transaction(async (tx) => {
      await tx.equipo.update({ where: { id }, data: { situacion: "RETIRADO" } });
      const r = await tx.partido.updateMany({
        where: { situacion: "PROGRAMADO", OR: [{ localId: id }, { visitanteId: id }] },
        data: { situacion: "ANULADO", ganadorId: null },
      });
      await registrar(sesion, "equipo.retirar", "Equipo", id, { partidosAnulados: r.count }, tx);
      return r.count;
    });
    invalidar(...tagsDeEquipo(equipo.edicionId));
    return { ok: true, mensaje: `Equipo retirado. Partidos pendientes anulados: ${anulados}.` };
  });
}

export async function crearUsuarioEquipo(equipoId: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const equipo = await db.equipo.findUnique({ where: { id: equipoId }, select: { usuarioId: true } });
    if (!equipo) return { ok: false, mensaje: "No encontramos ese equipo." };
    if (equipo.usuarioId) return { ok: false, mensaje: "Este equipo ya tiene usuario." };

    const v = validar(esquemaUsuario, { ...formAObjeto(fd), rol: "EQUIPO" });
    if (!v.ok) return v.resultado;
    if (await db.usuario.findUnique({ where: { usuario: v.datos.usuario }, select: { id: true } })) {
      return { ok: false, errores: { usuario: "Ese usuario ya existe" } };
    }
    const passwordHash = await hashearClave(v.datos.clave);
    const usuario = await db.$transaction(async (tx) => {
      const u = await tx.usuario.create({
        data: { usuario: v.datos.usuario, passwordHash, rol: "EQUIPO", correo: v.datos.correo || null },
      });
      await tx.equipo.update({ where: { id: equipoId }, data: { usuarioId: u.id } });
      await registrar(sesion, "equipo.crearUsuario", "Equipo", equipoId, { usuario: u.usuario }, tx);
      return u;
    });
    invalidar();
    return { ok: true, mensaje: `Usuario ${usuario.usuario} creado.` };
  });
}
