"use server";

import "server-only";
import type { NivelPatrocinio, PaquetePatrocinio } from "@prisma/client";
import * as z from "zod";
import { esPaqueteValido, parsearPatrocinioEdiciones } from "@/lib/admin/empresas";
import type { Resultado } from "@/lib/resultado";
import { esquemaCifra, texto } from "@/lib/schemas";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { ErrorAlmacenamiento, guardarArchivo } from "../../storage";
import { accion, formAObjeto, invalidar, MENSAJE_GUARDADO, validar } from "./base";

const PANEL = ["ADMIN"] as const; // Circuito global: solo administrador.

const esquemaMarca = z.object({
  nombre: texto("Falta el nombre de la empresa", 2),
  marca: z.string().trim().max(120).optional(),
  sector: z.string().trim().max(120).optional(),
  ordenPatrocinante: z.coerce.number().int().min(0).max(999).optional(),
  ordenEquipos: z.coerce.number().int().min(0).max(999).optional(),
});

const esquemaOrdenCarrusel = z.object({
  ordenPatrocinante: z.number().int().min(0).max(999).optional(),
  ordenEquipos: z.number().int().min(0).max(999).optional(),
});

const SECTOR_POR_DEFECTO = "Por definir";
const TAGS_MARCAS = [TAGS.patrocinantes, TAGS.empresas, TAGS.portada] as const;

function leerTipoPatrocinio(fd: FormData): "NINGUNO" | "PRINCIPAL" | "ALIADO" {
  const raw = String(fd.get("tipoPatrocinio") ?? "");
  if (raw === "PRINCIPAL" || raw === "ALIADO" || raw === "NINGUNO") return raw;
  if (fd.get("principal") === "on") return "PRINCIPAL";
  if (fd.get("aliado") === "on") return "ALIADO";
  return "NINGUNO";
}

function leerAlcance(fd: FormData): "CIRCUITO" | "REGIONAL" {
  return String(fd.get("alcance") ?? fd.get("nivel") ?? "") === "REGIONAL" ? "REGIONAL" : "CIRCUITO";
}

function leerPaquete(raw: FormDataEntryValue | null): PaquetePatrocinio | null {
  const str = String(raw ?? "");
  return esPaqueteValido(str) ? str : null;
}

/** Siguiente posición en el carrusel de patrocinantes (los nuevos van al final de su grupo). */
async function siguienteOrden(tx: Pick<typeof db, "patrocinante">, niveles: NivelPatrocinio[]) {
  const ult = await tx.patrocinante.aggregate({ where: { nivel: { in: niveles } }, _max: { orden: true } });
  return (ult._max.orden ?? 0) + 1;
}

const NIVELES_PRINCIPALES_BD: NivelPatrocinio[] = ["CIRCUITO", "REGIONAL"];

/** Sube el logo con el helper común. Devuelve la URL o un resultado de error listo para mostrar. */
async function guardarLogo(fd: FormData): Promise<{ url: string } | { url: null; error?: Resultado }> {
  const archivo = fd.get("logo");
  if (!(archivo instanceof File) || archivo.size === 0) return { url: null };
  try {
    const g = await guardarArchivo(archivo, { carpeta: "logos/empresas" });
    return { url: g.url };
  } catch (e) {
    if (e instanceof ErrorAlmacenamiento) return { url: null, error: { ok: false, mensaje: e.message } };
    throw e;
  }
}

/** Crea una empresa con logo opcional, relación comercial (patrocinante/aliado), alcance y paquetes. */
export async function crearMarca(_prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaMarca, formAObjeto(fd));
    if (!v.ok) return v.resultado;
    const logo = await guardarLogo(fd);
    if ("error" in logo && logo.error) return logo.error;

    const tipo = leerTipoPatrocinio(fd);
    const alcance = leerAlcance(fd);
    const paqueteCircuito = tipo === "PRINCIPAL" && alcance === "CIRCUITO" ? leerPaquete(fd.get("paqueteCircuito")) : null;
    const edicionesEntrada =
      tipo !== "NINGUNO" && alcance === "REGIONAL"
        ? parsearPatrocinioEdiciones(String(fd.get("edicionesJson") ?? "")).map((x) => ({
            edicionId: x.edicionId,
            paquete: tipo === "ALIADO" ? null : x.paquete,
          }))
        : [];
    const equipo = fd.get("equipo") === "on";

    const edicionesValidas = edicionesEntrada.length
      ? await db.edicion.findMany({
          where: { id: { in: edicionesEntrada.map((x) => x.edicionId) } },
          select: { id: true },
        })
      : [];
    const idsValidos = new Set(edicionesValidas.map((x) => x.id));
    const edicionesFinal = edicionesEntrada.filter((x) => idsValidos.has(x.edicionId));

    const e = await db.$transaction(async (tx) => {
      const emp = await tx.empresa.create({
        data: {
          nombre: v.datos.nombre,
          marca: v.datos.marca || null,
          sector: v.datos.sector || SECTOR_POR_DEFECTO,
          logoUrl: logo.url,
          mostrarEnCarrusel: equipo,
        },
      });
      if (tipo !== "NINGUNO") {
        const nivel: NivelPatrocinio = tipo === "ALIADO" ? "ALIADO" : alcance;
        const orden = await siguienteOrden(tx, tipo === "ALIADO" ? ["ALIADO"] : NIVELES_PRINCIPALES_BD);
        const pat = await tx.patrocinante.create({
          data: { empresaId: emp.id, nivel, paquete: paqueteCircuito, orden },
        });
        if (edicionesFinal.length > 0) {
          await tx.patrocinanteEdicion.createMany({
            data: edicionesFinal.map((ed) => ({
              patrocinanteId: pat.id,
              edicionId: ed.edicionId,
              paquete: ed.paquete,
            })),
          });
        }
      }
      await registrar(
        sesion,
        "marca.crear",
        "Empresa",
        emp.id,
        { nombre: emp.nombre, tipo, alcance: tipo === "PRINCIPAL" ? alcance : null, equipo },
        tx,
      );
      return emp;
    });
    invalidar(...TAGS_MARCAS);
    return { ok: true, mensaje: `Empresa «${e.marca || e.nombre}» creada.` };
  });
}

/** Edita datos de empresa, relación comercial (Principal/Aliado), alcance (Circuito/Por parada) y paquetes. */
export async function editarMarca(empresaId: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaMarca, formAObjeto(fd));
    if (!v.ok) return v.resultado;

    const tieneTipo = fd.has("tipoPatrocinio");
    const tipo = leerTipoPatrocinio(fd);
    const alcance = leerAlcance(fd);
    const paqueteCircuito = tipo === "PRINCIPAL" && alcance === "CIRCUITO" ? leerPaquete(fd.get("paqueteCircuito")) : null;
    const edicionesEntrada =
      tipo !== "NINGUNO" && alcance === "REGIONAL"
        ? parsearPatrocinioEdiciones(String(fd.get("edicionesJson") ?? "")).map((x) => ({
            edicionId: x.edicionId,
            paquete: tipo === "ALIADO" ? null : x.paquete,
          }))
        : [];
    const edicionesValidas = edicionesEntrada.length
      ? await db.edicion.findMany({
          where: { id: { in: edicionesEntrada.map((x) => x.edicionId) } },
          select: { id: true },
        })
      : [];
    const idsValidos = new Set(edicionesValidas.map((x) => x.id));
    const edicionesFinal = edicionesEntrada.filter((x) => idsValidos.has(x.edicionId));

    const res = await db.$transaction(async (tx) => {
      const emp = await tx.empresa.findUnique({
        where: { id: empresaId },
        select: { patrocinante: { select: { id: true, nivel: true, usuarioId: true } } },
      });
      if (!emp) return { ok: false as const, mensaje: "No encontramos esa empresa." };

      await tx.empresa.update({
        where: { id: empresaId },
        data: {
          nombre: v.datos.nombre,
          marca: v.datos.marca || null,
          sector: v.datos.sector || SECTOR_POR_DEFECTO,
          ...(v.datos.ordenEquipos !== undefined ? { ordenCarrusel: v.datos.ordenEquipos } : {}),
        },
      });

      if (tieneTipo) {
        if (tipo === "NINGUNO") {
          if (emp.patrocinante) {
            if (emp.patrocinante.usuarioId) {
              return { ok: false as const, mensaje: "Esta empresa tiene un usuario de patrocinante y no puede quitarse de patrocinio." };
            }
            await tx.impresionMarca.deleteMany({ where: { patrocinanteId: emp.patrocinante.id } });
            await tx.patrocinante.delete({ where: { id: emp.patrocinante.id } });
          }
        } else {
          const nivel: NivelPatrocinio = tipo === "ALIADO" ? "ALIADO" : alcance;
          const esNuevoGrupo =
            !emp.patrocinante ||
            (emp.patrocinante.nivel === "ALIADO") !== (tipo === "ALIADO");
          const patId = emp.patrocinante
            ? (
                await tx.patrocinante.update({
                  where: { id: emp.patrocinante.id },
                  data: {
                    nivel,
                    paquete: paqueteCircuito,
                    ...(esNuevoGrupo
                      ? { orden: await siguienteOrden(tx, tipo === "ALIADO" ? ["ALIADO"] : NIVELES_PRINCIPALES_BD) }
                      : v.datos.ordenPatrocinante !== undefined
                        ? { orden: v.datos.ordenPatrocinante }
                        : {}),
                  },
                  select: { id: true },
                })
              ).id
            : (
                await tx.patrocinante.create({
                  data: {
                    empresaId,
                    nivel,
                    paquete: paqueteCircuito,
                    orden: await siguienteOrden(tx, tipo === "ALIADO" ? ["ALIADO"] : NIVELES_PRINCIPALES_BD),
                  },
                  select: { id: true },
                })
              ).id;

          await tx.patrocinanteEdicion.deleteMany({ where: { patrocinanteId: patId } });
          if (edicionesFinal.length > 0) {
            await tx.patrocinanteEdicion.createMany({
              data: edicionesFinal.map((ed) => ({
                patrocinanteId: patId,
                edicionId: ed.edicionId,
                paquete: ed.paquete,
              })),
            });
          }
        }
      } else if (emp.patrocinante && v.datos.ordenPatrocinante !== undefined) {
        await tx.patrocinante.update({
          where: { id: emp.patrocinante.id },
          data: { orden: v.datos.ordenPatrocinante },
        });
      }

      await registrar(sesion, "marca.editar", "Empresa", empresaId, { tipo: tieneTipo ? tipo : undefined }, tx);
      return { ok: true as const };
    });

    if (!res.ok) return res;
    invalidar(...TAGS_MARCAS);
    return MENSAJE_GUARDADO;
  });
}

/** Actualiza únicamente el orden de portada desde /admin/carruseles. */
export async function guardarOrdenCarrusel(
  empresaId: number,
  valores: { ordenPatrocinante?: number; ordenEquipos?: number },
): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const v = esquemaOrdenCarrusel.safeParse(valores);
    if (!v.success) return { ok: false, mensaje: "El orden debe ser un número entero entre 0 y 999." };
    const emp = await db.empresa.findUnique({
      where: { id: empresaId },
      select: { patrocinante: { select: { id: true } } },
    });
    if (!emp) return { ok: false, mensaje: "No encontramos esa empresa." };

    await db.$transaction(async (tx) => {
      if (v.data.ordenEquipos !== undefined) {
        await tx.empresa.update({
          where: { id: empresaId },
          data: { ordenCarrusel: v.data.ordenEquipos },
        });
      }
      if (v.data.ordenPatrocinante !== undefined && emp.patrocinante) {
        await tx.patrocinante.update({
          where: { id: emp.patrocinante.id },
          data: { orden: v.data.ordenPatrocinante },
        });
      }
      await registrar(sesion, "marca.orden", "Empresa", empresaId, v.data, tx);
    });
    invalidar(...TAGS_MARCAS);
    return { ok: true, mensaje: "Orden actualizado." };
  });
}

/** Sube o cambia el logo: actualiza la empresa y, si el patrocinante tenía uno propio, también ese. */
export async function subirLogoMarca(empresaId: number, fd: FormData): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const emp = await db.empresa.findUnique({ where: { id: empresaId }, select: { id: true, patrocinante: { select: { id: true, logoUrl: true } } } });
    if (!emp) return { ok: false, mensaje: "No encontramos esa marca." };
    const logo = await guardarLogo(fd);
    if ("error" in logo && logo.error) return logo.error;
    if (!logo.url) return { ok: false, mensaje: "Selecciona un archivo PNG, JPG o WebP." };
    await db.$transaction(async (tx) => {
      await tx.empresa.update({ where: { id: empresaId }, data: { logoUrl: logo.url } });
      if (emp.patrocinante?.logoUrl) await tx.patrocinante.update({ where: { id: emp.patrocinante.id }, data: { logoUrl: logo.url } });
      await registrar(sesion, "marca.logo", "Empresa", empresaId, undefined, tx);
    });
    invalidar(...TAGS_MARCAS);
    return { ok: true, mensaje: "Logo actualizado." };
  });
}

/**
 * Enciende o apaga una marca en «principales» o «aliados». Son excluyentes: al encender una se apaga la otra.
 * Apagar quita al patrocinante (y sus impresiones), nunca la empresa.
 */
export async function alternarNivelMarca(empresaId: number, grupo: "principal" | "aliado"): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const emp = await db.empresa.findUnique({ where: { id: empresaId }, select: { patrocinante: { select: { id: true, nivel: true } } } });
    if (!emp) return { ok: false, mensaje: "No encontramos esa marca." };
    const p = emp.patrocinante;
    const esPrincipal = p ? NIVELES_PRINCIPALES_BD.includes(p.nivel) : false;
    const esAliado = p?.nivel === "ALIADO";
    const estabaEncendido = grupo === "principal" ? esPrincipal : esAliado;

    await db.$transaction(async (tx) => {
      if (estabaEncendido && p) {
        await tx.impresionMarca.deleteMany({ where: { patrocinanteId: p.id } });
        await tx.patrocinante.delete({ where: { id: p.id } });
      } else if (p) {
        // Estaba en el otro grupo: pasa a este, al final de la fila y limpia paquete/paradas previas.
        const nivel: NivelPatrocinio = grupo === "principal" ? "CIRCUITO" : "ALIADO";
        const orden = await siguienteOrden(tx, grupo === "principal" ? NIVELES_PRINCIPALES_BD : ["ALIADO"]);
        await tx.patrocinanteEdicion.deleteMany({ where: { patrocinanteId: p.id } });
        await tx.patrocinante.update({ where: { id: p.id }, data: { nivel, paquete: null, orden } });
      } else {
        const nivel: NivelPatrocinio = grupo === "principal" ? "CIRCUITO" : "ALIADO";
        const orden = await siguienteOrden(tx, grupo === "principal" ? NIVELES_PRINCIPALES_BD : ["ALIADO"]);
        await tx.patrocinante.create({ data: { empresaId, nivel, orden } });
      }
      await registrar(sesion, "marca.nivel", "Empresa", empresaId, { grupo, encendido: !estabaEncendido }, tx);
    });
    invalidar(...TAGS_MARCAS);
    return { ok: true, mensaje: estabaEncendido ? "Quitada del carrusel." : "Agregada al carrusel." };
  });
}

/** Activa o quita una empresa de «Equipos» en la portada. Independiente de principal y aliado. */
export async function alternarCarrusel(empresaId: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const e = await db.empresa.findUnique({ where: { id: empresaId }, select: { mostrarEnCarrusel: true } });
    if (!e) return { ok: false, mensaje: "No encontramos esa marca." };
    await db.empresa.update({ where: { id: empresaId }, data: { mostrarEnCarrusel: !e.mostrarEnCarrusel } });
    await registrar(sesion, "empresa.carrusel", "Empresa", empresaId, { mostrar: !e.mostrarEnCarrusel });
    invalidar(...TAGS_MARCAS);
    return { ok: true, mensaje: e.mostrarEnCarrusel ? "Quitada del carrusel." : "Agregada al carrusel." };
  });
}

/** Borra la marca solo si nunca jugó ni se preinscribió. Si no, solo se apagan sus interruptores. */
export async function eliminarMarca(empresaId: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const emp = await db.empresa.findUnique({
      where: { id: empresaId },
      select: { _count: { select: { equipos: true, preinscripciones: true } }, patrocinante: { select: { id: true, usuarioId: true } } },
    });
    if (!emp) return { ok: false, mensaje: "No encontramos esa marca." };
    if (emp._count.equipos > 0 || emp._count.preinscripciones > 0) {
      return { ok: false, mensaje: "Esta marca tiene equipos o inscripciones: no se puede borrar. Apaga sus interruptores para sacarla de los carruseles." };
    }
    if (emp.patrocinante?.usuarioId) {
      return { ok: false, mensaje: "Esta marca tiene un usuario de patrocinante: no se puede borrar. Apaga sus interruptores." };
    }
    await db.$transaction(async (tx) => {
      if (emp.patrocinante) {
        await tx.impresionMarca.deleteMany({ where: { patrocinanteId: emp.patrocinante.id } });
        await tx.patrocinante.delete({ where: { id: emp.patrocinante.id } });
      }
      await tx.empresa.delete({ where: { id: empresaId } });
      await registrar(sesion, "marca.eliminar", "Empresa", empresaId, undefined, tx);
    });
    invalidar(...TAGS_MARCAS);
    return { ok: true, mensaje: "Marca eliminada." };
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
