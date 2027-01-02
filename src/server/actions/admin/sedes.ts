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
const MIMES_LOGO_SEDE = new Set(["image/png", "image/jpeg", "image/webp"]);

function generarSlug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "sede";
}

async function slugUnico(estadoId: number, base: string, excluirId: number): Promise<string> {
  const limpio = generarSlug(base);
  for (let i = 1; i <= 50; i++) {
    const candidato = i === 1 ? limpio : `${limpio}-${i}`;
    const existe = await db.sede.findFirst({
      where: { estadoId, slug: candidato, NOT: excluirId ? { id: excluirId } : undefined },
      select: { id: true },
    });
    if (!existe) return candidato;
  }
  return `${limpio}-${Date.now()}`;
}

async function guardarLogoArchivo(archivo: File): Promise<{ url: string; proveedor: string; contentType: string; bytes: number } | { error: string }> {
  if (!MIMES_LOGO_SEDE.has(archivo.type)) {
    return { error: "Solo se permiten imágenes PNG, JPG o WebP (no PDF)." };
  }
  try {
    return await guardarArchivo(archivo, { carpeta: "logos/sedes" });
  } catch (e) {
    return {
      error: e instanceof ErrorAlmacenamiento ? e.message : "No pudimos subir el archivo. Intenta de nuevo.",
    };
  }
}

/** id = 0 crea una sede. Asignarla a una edición (en Ediciones) quita «Sede por confirmar». */
export async function guardarSede(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaSede, formAObjeto(fd));
    if (!v.ok) return v.resultado;
    const d = v.datos;

    const existente = id
      ? await db.sede.findUnique({ where: { id }, select: { slug: true, estadoId: true, canchas: true } })
      : null;
    if (id && !existente) {
      return { ok: false, mensaje: "No encontramos esa sede." };
    }
    if (existente && existente.estadoId !== d.estadoId) {
      const usos = await db.edicion.count({ where: { sedeId: id } });
      if (usos > 0) {
        return {
          ok: false,
          mensaje: "Esta sede tiene paradas asignadas. Reasígnalas en Ediciones para cambiar el estado.",
        };
      }
    }
    if (existente && existente.canchas !== d.canchas) {
      const enJuego = await db.edicion.count({ where: { sedeId: id, situacion: "EN_JUEGO" } });
      if (enJuego > 0) {
        return {
          ok: false,
          mensaje: "Aún no puedes actualizar las canchas de esta sede, hay un torneo en juego.",
        };
      }
    }
    const slug =
      existente && existente.estadoId === d.estadoId
        ? existente.slug
        : await slugUnico(d.estadoId, d.slug || d.nombre, id);

    const archivoLogo = fd.get("logo");
    let logoUrl: string | undefined;
    if (archivoLogo instanceof File && archivoLogo.size > 0) {
      const subido = await guardarLogoArchivo(archivoLogo);
      if ("error" in subido) return { ok: false, mensaje: subido.error };
      logoUrl = subido.url;
    }

    const datos = {
      estadoId: d.estadoId,
      nombre: d.nombre,
      slug,
      ciudad: d.ciudad,
      canchas: d.canchas,
      direccion: d.direccion || null,
      contacto: d.contacto || null,
      estacionamiento: d.estacionamiento || null,
      url: d.url || null,
      mapaUrl: d.mapaUrl || null,
      ...(logoUrl ? { logoUrl } : {}),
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
      TAGS.portada,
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
      return { ok: false, mensaje: "Selecciona un archivo PNG, JPG o WebP." };
    }

    const guardado = await guardarLogoArchivo(archivo);
    if ("error" in guardado) {
      return { ok: false, mensaje: guardado.error };
    }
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
  });
  return r as Resultado & { logoUrl?: string };
}
