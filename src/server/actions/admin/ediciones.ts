"use server";

import "server-only";
import type { Resultado } from "@/lib/resultado";
import { esquemaEdicion } from "@/lib/schemas";
import { TAGS } from "@/lib/tags";
import { TEMPORADA } from "@/lib/constantes";
import { FORMATOS } from "@/lib/formatos";
import { db } from "../../db";
import { notificarAperturaEdicion } from "../../notificaciones";
import { registrar } from "../../services/auditoria";
import { accion, formAObjeto, invalidar, MENSAJE_GUARDADO, validar } from "./base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

/** id = 0 crea una edición nueva; si no, edita la existente. */
export async function guardarEdicion(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaEdicion, formAObjeto(fd, ["categorias"]));
    if (!v.ok) return v.resultado;
    const { categorias, ...e } = v.datos;

    const cats = await db.categoria.findMany({ where: { codigo: { in: categorias } }, select: { id: true } });
    const dup = await db.edicion.findFirst({
      where: { estadoId: e.estadoId, temporada: TEMPORADA, numero: e.numero, NOT: id ? { id } : undefined },
      select: { id: true },
    });
    if (dup) return { ok: false, errores: { numero: "Ya existe una edición con ese número en este estado" } };

    // Valores oficiales del formato: se ignora cualquier cifra enviada desde el navegador.
    const f = FORMATOS[e.formato];
    const datos = {
      ...e,
      sedeId: e.sedeId || null,
      precioJugador: f.precioJugador,
      minimoEquipo: f.minimoEquipo,
      minimoJugadores: f.minimoJugadores,
      partidosGarantizados: f.partidosGarantizados,
      partidosFinal: f.partidosFinal,
    };
    const guardada = await db.$transaction(async (tx) => {
      const ed = id
        ? await tx.edicion.update({ where: { id }, data: datos })
        : await tx.edicion.create({ data: { ...datos, temporada: TEMPORADA } });
      await tx.edicionCategoria.deleteMany({ where: { edicionId: ed.id } });
      await tx.edicionCategoria.createMany({
        data: cats.map((c) => ({ edicionId: ed.id, categoriaId: c.id })),
      });
      await registrar(sesion, id ? "edicion.editar" : "edicion.crear", "Edicion", ed.id, { ciudad: ed.ciudad }, tx);
      return ed;
    });
    invalidar(TAGS.ediciones, TAGS.portada, TAGS.sedes, TAGS.edicion(guardada.id));
    return MENSAJE_GUARDADO;
  });
}

const SITUACIONES = [
  "PROXIMAMENTE",
  "INSCRIPCIONES_ABIERTAS",
  "INSCRIPCIONES_CERRADAS",
  "EN_JUEGO",
  "FINALIZADA",
] as const;

/**
 * Abrir/cerrar inscripciones es cambiar la situación. Al pasar a
 * INSCRIPCIONES_ABIERTAS se avisa a quienes pidieron «Notifícame».
 */
export async function cambiarSituacion(edicionId: number, situacion: string): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    if (!(SITUACIONES as readonly string[]).includes(situacion)) return { ok: false, mensaje: "Situación no válida." };
    const nueva = situacion as (typeof SITUACIONES)[number];
    const antes = await db.edicion.findUnique({ where: { id: edicionId }, select: { situacion: true, ciudad: true } });
    if (!antes) return { ok: false, mensaje: "No encontramos esa edición." };
    if (antes.situacion === nueva) return { ok: true, mensaje: "Ya estaba así." };

    await db.edicion.update({ where: { id: edicionId }, data: { situacion: nueva } });
    await registrar(sesion, "edicion.situacion", "Edicion", edicionId, { de: antes.situacion, a: nueva });
    invalidar(TAGS.ediciones, TAGS.portada, TAGS.edicion(edicionId), TAGS.tabla(edicionId));

    if (nueva === "INSCRIPCIONES_ABIERTAS") {
      const r = await notificarAperturaEdicion(edicionId, antes.ciudad);
      return { ok: true, mensaje: `Inscripciones abiertas. Avisos enviados: ${r.enviados} de ${r.pendientes}.` };
    }
    return { ok: true, mensaje: "Situación actualizada." };
  });
}
