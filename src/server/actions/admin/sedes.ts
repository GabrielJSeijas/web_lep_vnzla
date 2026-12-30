"use server";

import "server-only";
import type { Resultado } from "@/lib/resultado";
import { esquemaSede } from "@/lib/schemas";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { ErrorAlmacenamiento, guardarArchivo } from "../../storage";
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

/** Sube o reemplaza el logo de una sede usando el helper compartido de S0. */
export async function subirLogoSede(sedeId: number, fd: FormData): Promise<Resultado & { logoUrl?: string }> {
  const r = await accion(PANEL, async (sesion) => {
    const sede = await db.sede.findUnique({ where: { id: sedeId }, select: { id: true, nombre: true } });
    if (!sede) return { ok: false, mensaje: "No encontramos esa sede." };

    const archivo = fd.get("logo");
    if (!(archivo instanceof File) || archivo.size === 0) {
      return { ok: false, mensaje: "Selecciona un archivo PNG, JPG, WebP o PDF." };
    }

    try {
      const guardado = await guardarArchivo(archivo, { carpeta: "logos/sedes" });
      await db.sede.update({
        where: { id: sede.id },
        data: { logoUrl: guardado.url },
      });
      const edicionesAfectadas = await db.edicion.findMany({
        where: { sedeId: sede.id },
        select: { id: true },
      });
      await registrar(sesion, "sede.subirLogo", "Sede", sede.id, {
        proveedor: guardado.proveedor,
        contentType: guardado.contentType,
        bytes: guardado.bytes,
      });
      invalidar(
        TAGS.sedes,
        TAGS.ediciones,
        TAGS.portada,
        ...edicionesAfectadas.map((e) => TAGS.edicion(e.id)),
      );
      return { ok: true, mensaje: "Logo de sede actualizado.", logoUrl: guardado.url } as Resultado;
    } catch (e) {
      const msg =
        e instanceof ErrorAlmacenamiento ? e.message : "No pudimos subir el archivo. Intenta de nuevo.";
      return { ok: false, mensaje: msg };
    }
  });
  return r as Resultado & { logoUrl?: string };
}
