"use server";

import "server-only";
import type { Resultado } from "@/lib/resultado";
import { esquemaSede } from "@/lib/schemas";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { accion, formAObjeto, invalidar, MENSAJE_GUARDADO, validar } from "./base";

const PANEL = ["ADMIN"] as const; // Circuito global: solo administrador.

/** id = 0 crea una sede. Asignarla a una edición (en Ediciones) quita «Sede por confirmar». */
export async function guardarSede(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaSede, formAObjeto(fd));
    if (!v.ok) return v.resultado;
    const d = v.datos;
    const dup = await db.sede.findFirst({
      where: { estadoId: d.estadoId, slug: d.slug, NOT: id ? { id } : undefined },
      select: { id: true },
    });
    if (dup) return { ok: false, errores: { slug: "Ya hay una sede con ese enlace en este estado" } };

    const datos = {
      ...d,
      direccion: d.direccion || null,
      contacto: d.contacto || null,
      estacionamiento: d.estacionamiento || null,
      url: d.url || null,
    };
    const sede = id
      ? await db.sede.update({ where: { id }, data: datos })
      : await db.sede.create({ data: datos });
    const edicionesAfectadas = await db.edicion.findMany({
      where: { sedeId: sede.id },
      select: { id: true },
    });
    await registrar(sesion, id ? "sede.editar" : "sede.crear", "Sede", sede.id, { nombre: sede.nombre, canchas: sede.canchas });
    invalidar(
      TAGS.sedes,
      TAGS.ediciones,
      TAGS.partidos,
      ...edicionesAfectadas.map((e) => TAGS.edicion(e.id)),
    );
    return MENSAJE_GUARDADO;
  });
}

export async function borrarSede(id: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const usos = await db.edicion.count({ where: { sedeId: id } });
    if (usos > 0) return { ok: false, mensaje: "Esta sede está asignada a una edición. Quítala de allí primero." };
    await db.sede.delete({ where: { id } });
    await registrar(sesion, "sede.borrar", "Sede", id);
    invalidar(TAGS.sedes);
    return { ok: true, mensaje: "Sede eliminada." };
  });
}
