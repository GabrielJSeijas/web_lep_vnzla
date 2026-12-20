"use server";

import "server-only";
import * as z from "zod";
import type { Resultado } from "@/lib/resultado";
import { esquemaCifra, esquemaPatrocinante, texto } from "@/lib/schemas";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { accion, formAObjeto, invalidar, MENSAJE_GUARDADO, validar } from "./base";

const PANEL = ["ADMIN"] as const; // Circuito global: solo administrador.

const esquemaEmpresa = z.object({
  nombre: texto("Falta el nombre de la empresa", 2),
  marca: z.string().trim().max(120).optional(),
  sector: texto("Falta el sector", 2),
  // TODO Vercel Blob: hoy el logo es una ruta en /public (p. ej. /logos/empresas/x.png)
  // o una URL. Cuando esté Blob, aquí se sube el archivo y se guarda su URL.
  logoUrl: z.string().trim().max(300).optional(),
});

export async function crearEmpresa(_prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaEmpresa, formAObjeto(fd));
    if (!v.ok) return v.resultado;
    const e = await db.empresa.create({
      data: { nombre: v.datos.nombre, marca: v.datos.marca || null, sector: v.datos.sector, logoUrl: v.datos.logoUrl || null },
    });
    await registrar(sesion, "empresa.crear", "Empresa", e.id, { nombre: e.nombre });
    invalidar(TAGS.empresas);
    return MENSAJE_GUARDADO;
  });
}

/** id = 0 crea el patrocinante; si no, lo edita. Un patrocinante por empresa. */
export async function guardarPatrocinante(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaPatrocinante, formAObjeto(fd, ["ediciones"]));
    if (!v.ok) return v.resultado;
    const { ediciones, logoUrl, ...d } = v.datos;
    const dup = await db.patrocinante.findFirst({
      where: { empresaId: d.empresaId, NOT: id ? { id } : undefined },
      select: { id: true },
    });
    if (dup) return { ok: false, errores: { empresaId: "Esa empresa ya es patrocinante" } };

    await db.$transaction(async (tx) => {
      const datos = { ...d, logoUrl: logoUrl || null };
      const p = id ? await tx.patrocinante.update({ where: { id }, data: datos }) : await tx.patrocinante.create({ data: datos });
      await tx.patrocinioEdicion.deleteMany({ where: { patrocinanteId: p.id } });
      await tx.patrocinioEdicion.createMany({ data: ediciones.map((edicionId) => ({ patrocinanteId: p.id, edicionId })) });
      await registrar(sesion, id ? "patrocinante.editar" : "patrocinante.crear", "Patrocinante", p.id, undefined, tx);
      return p;
    });
    invalidar(TAGS.patrocinantes, TAGS.portada);
    return MENSAJE_GUARDADO;
  });
}

export async function quitarPatrocinante(id: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    await db.$transaction(async (tx) => {
      await tx.impresionMarca.deleteMany({ where: { patrocinanteId: id } });
      await tx.patrocinante.delete({ where: { id } });
      await registrar(sesion, "patrocinante.quitar", "Patrocinante", id, undefined, tx);
    });
    invalidar(TAGS.patrocinantes, TAGS.portada);
    return { ok: true, mensaje: "Patrocinante quitado." };
  });
}

/** Activa o quita una empresa de «Empresas que ya jugaron». */
export async function alternarCarrusel(empresaId: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const e = await db.empresa.findUnique({ where: { id: empresaId }, select: { mostrarEnCarrusel: true } });
    if (!e) return { ok: false, mensaje: "No encontramos esa empresa." };
    await db.empresa.update({ where: { id: empresaId }, data: { mostrarEnCarrusel: !e.mostrarEnCarrusel } });
    await registrar(sesion, "empresa.carrusel", "Empresa", empresaId, { mostrar: !e.mostrarEnCarrusel });
    invalidar(TAGS.empresas, TAGS.portada);
    return { ok: true, mensaje: e.mostrarEnCarrusel ? "Quitada del carrusel." : "Agregada al carrusel." };
  });
}

export async function guardarCifra(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaCifra, formAObjeto(fd));
    if (!v.ok) return v.resultado;
    const c = id ? await db.cifra.update({ where: { id }, data: v.datos }) : await db.cifra.create({ data: v.datos });
    await registrar(sesion, id ? "cifra.editar" : "cifra.crear", "Cifra", c.id);
    invalidar(TAGS.cifras, TAGS.portada);
    return MENSAJE_GUARDADO;
  });
}

export async function borrarCifra(id: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    await db.cifra.delete({ where: { id } });
    await registrar(sesion, "cifra.borrar", "Cifra", id);
    invalidar(TAGS.cifras, TAGS.portada);
    return { ok: true, mensaje: "Cifra eliminada." };
  });
}

/** Sube o baja una cifra intercambiando su orden con la vecina. */
export async function moverCifra(id: number, sentido: "subir" | "bajar"): Promise<Resultado> {
  return accion(["ADMIN"], async (sesion) => {
    const todas = await db.cifra.findMany({ orderBy: [{ orden: "asc" }, { id: "asc" }], select: { id: true } });
    const i = todas.findIndex((c) => c.id === id);
    const j = sentido === "subir" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= todas.length) return { ok: true };
    const nuevo = todas.map((c) => c.id);
    [nuevo[i], nuevo[j]] = [nuevo[j], nuevo[i]];
    await db.$transaction(nuevo.map((cid, k) => db.cifra.update({ where: { id: cid }, data: { orden: k + 1 } })));
    await registrar(sesion, "cifra.orden", "Cifra", id, { sentido });
    invalidar(TAGS.cifras, TAGS.portada);
    return { ok: true, mensaje: "Orden actualizado." };
  });
}

/** Marca una solicitud de patrocinio como atendida (o la devuelve a pendiente). */
export async function alternarSolicitudAtendida(id: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const s = await db.solicitudPatrocinio.findUnique({ where: { id }, select: { atendida: true } });
    if (!s) return { ok: false, mensaje: "No encontramos esa solicitud." };
    await db.solicitudPatrocinio.update({ where: { id }, data: { atendida: !s.atendida } });
    await registrar(sesion, "solicitud.atendida", "SolicitudPatrocinio", id, { atendida: !s.atendida });
    invalidar();
    return { ok: true };
  });
}

export async function alternarAvisoAvisado(id: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const s = await db.solicitudAviso.findUnique({ where: { id }, select: { avisado: true } });
    if (!s) return { ok: false, mensaje: "No encontramos ese aviso." };
    await db.solicitudAviso.update({ where: { id }, data: { avisado: !s.avisado } });
    await registrar(sesion, "aviso.avisado", "SolicitudAviso", id, { avisado: !s.avisado });
    invalidar();
    return { ok: true };
  });
}
