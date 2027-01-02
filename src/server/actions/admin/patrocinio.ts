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
  ordenPatrocinante: z.number().int().min(1).max(999).optional(),
  ordenEquipos: z.number().int().min(1).max(999).optional(),
});

const SECTOR_POR_DEFECTO = "Por definir";
const TAGS_MARCAS = [TAGS.patrocinantes, TAGS.empresas, TAGS.portada] as const;

function leerBool(fd: FormData, key: string): boolean {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
}

function leerAlcanceKey(fd: FormData, key: string): "CIRCUITO" | "REGIONAL" {
  return String(fd.get(key) ?? "") === "REGIONAL" ? "REGIONAL" : "CIRCUITO";
}

function leerPaquete(raw: FormDataEntryValue | null): PaquetePatrocinio | null {
  const str = String(raw ?? "");
  return esPaqueteValido(str) ? str : null;
}

/** Siguiente posición en el carrusel de patrocinantes (solo legado de columna `orden`). */
async function siguienteOrden(tx: Pick<typeof db, "patrocinante">, niveles: NivelPatrocinio[]) {
  const ult = await tx.patrocinante.aggregate({ where: { nivel: { in: niveles } }, _max: { orden: true } });
  return (ult._max.orden ?? 0) + 1;
}

const NIVELES_PRINCIPALES_BD: NivelPatrocinio[] = ["CIRCUITO", "REGIONAL"];

async function filtrarEdicionesValidas(entradas: { edicionId: number; paquete: PaquetePatrocinio | null }[]) {
  if (entradas.length === 0) return [];
  const validas = await db.edicion.findMany({
    where: { id: { in: entradas.map((x) => x.edicionId) } },
    select: { id: true },
  });
  const ids = new Set(validas.map((x) => x.id));
  return entradas.filter((x) => ids.has(x.edicionId));
}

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

/** Crea una empresa con logo opcional y roles comerciales independientes (Patrocinante y/o Aliado). */
export async function crearMarca(_prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaMarca, formAObjeto(fd));
    if (!v.ok) return v.resultado;
    const logo = await guardarLogo(fd);
    if ("error" in logo && logo.error) return logo.error;

    const esPat = leerBool(fd, "esPatrocinante");
    const esAli = leerBool(fd, "esAliado");
    const alcancePat = leerAlcanceKey(fd, "alcancePatrocinante");
    const alcanceAli = leerAlcanceKey(fd, "alcanceAliado");
    const paquetePat = esPat && alcancePat === "CIRCUITO" ? leerPaquete(fd.get("paquetePatrocinante")) : null;
    const paqueteAli = esAli && alcanceAli === "CIRCUITO" ? leerPaquete(fd.get("paqueteAliado")) : null;
    const equipo = leerBool(fd, "equipo");

    const [edsPat, edsAli] = await Promise.all([
      esPat && alcancePat === "REGIONAL"
        ? filtrarEdicionesValidas(parsearPatrocinioEdiciones(String(fd.get("edicionesPatrocinanteJson") ?? "")))
        : Promise.resolve([]),
      esAli && alcanceAli === "REGIONAL"
        ? filtrarEdicionesValidas(parsearPatrocinioEdiciones(String(fd.get("edicionesAliadoJson") ?? "")))
        : Promise.resolve([]),
    ]);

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
      if (esPat || esAli) {
        const nivelLegado: NivelPatrocinio = esPat ? alcancePat : "ALIADO";
        const orden = await siguienteOrden(tx, esPat ? NIVELES_PRINCIPALES_BD : ["ALIADO"]);
        const pat = await tx.patrocinante.create({
          data: {
            empresaId: emp.id,
            nivel: nivelLegado,
            paquete: paquetePat,
            esPatrocinante: esPat,
            esAliado: esAli,
            aliadoPorParada: esAli && alcanceAli === "REGIONAL",
            paqueteAliado: paqueteAli,
            orden,
          },
        });
        const filas = [
          ...edsPat.map((ed) => ({
            patrocinanteId: pat.id,
            edicionId: ed.edicionId,
            tipo: "PATROCINANTE" as const,
            paquete: ed.paquete,
          })),
          ...edsAli.map((ed) => ({
            patrocinanteId: pat.id,
            edicionId: ed.edicionId,
            tipo: "ALIADO" as const,
            paquete: ed.paquete,
          })),
        ];
        if (filas.length > 0) {
          await tx.patrocinanteEdicion.createMany({ data: filas });
        }
      }
      await registrar(
        sesion,
        "marca.crear",
        "Empresa",
        emp.id,
        { nombre: emp.nombre, esPatrocinante: esPat, esAliado: esAli, equipo },
        tx,
      );
      return emp;
    });
    invalidar(...TAGS_MARCAS);
    return { ok: true, mensaje: `Empresa «${e.marca || e.nombre}» creada.` };
  });
}

/**
 * Edita datos de empresa y roles comerciales independientes (Patrocinante y/o Aliado).
 * Desactivar un rol NUNCA borra el histórico guardado en PatrocinanteEdicion.
 */
export async function editarMarca(empresaId: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaMarca, formAObjeto(fd));
    if (!v.ok) return v.resultado;

    const tieneRoles = fd.has("rolesForm");
    const esPat = leerBool(fd, "esPatrocinante");
    const esAli = leerBool(fd, "esAliado");
    const alcancePat = leerAlcanceKey(fd, "alcancePatrocinante");
    const alcanceAli = leerAlcanceKey(fd, "alcanceAliado");
    const paquetePat = esPat && alcancePat === "CIRCUITO" ? leerPaquete(fd.get("paquetePatrocinante")) : null;
    const paqueteAli = esAli && alcanceAli === "CIRCUITO" ? leerPaquete(fd.get("paqueteAliado")) : null;

    const [edsPat, edsAli] = tieneRoles
      ? await Promise.all([
          esPat && alcancePat === "REGIONAL"
            ? filtrarEdicionesValidas(parsearPatrocinioEdiciones(String(fd.get("edicionesPatrocinanteJson") ?? "")))
            : Promise.resolve([]),
          esAli && alcanceAli === "REGIONAL"
            ? filtrarEdicionesValidas(parsearPatrocinioEdiciones(String(fd.get("edicionesAliadoJson") ?? "")))
            : Promise.resolve([]),
        ])
      : [[], []];

    const res = await db.$transaction(async (tx) => {
      const emp = await tx.empresa.findUnique({
        where: { id: empresaId },
        select: { patrocinante: { select: { id: true, nivel: true, paquete: true, aliadoPorParada: true, paqueteAliado: true } } },
      });
      if (!emp) return { ok: false as const, mensaje: "No encontramos esa empresa." };

      await tx.empresa.update({
        where: { id: empresaId },
        data: {
          nombre: v.datos.nombre,
          marca: v.datos.marca || null,
          sector: v.datos.sector || SECTOR_POR_DEFECTO,
        },
      });

      if (tieneRoles) {
        if (emp.patrocinante) {
          const prev = emp.patrocinante;
          const nivelLegado: NivelPatrocinio = esPat
            ? alcancePat
            : esAli
              ? "ALIADO"
              : prev.nivel;
          await tx.patrocinante.update({
            where: { id: prev.id },
            data: {
              nivel: nivelLegado,
              esPatrocinante: esPat,
              esAliado: esAli,
              ...(esPat ? { paquete: paquetePat } : {}),
              ...(esAli ? { aliadoPorParada: alcanceAli === "REGIONAL", paqueteAliado: paqueteAli } : {}),
            },
          });

          // Actualizar solo las filas del tipo cuando el rol está activo; si se apaga, se conserva el histórico.
          if (esPat && alcancePat === "REGIONAL") {
            await tx.patrocinanteEdicion.deleteMany({ where: { patrocinanteId: prev.id, tipo: "PATROCINANTE" } });
            if (edsPat.length > 0) {
              await tx.patrocinanteEdicion.createMany({
                data: edsPat.map((ed) => ({
                  patrocinanteId: prev.id,
                  edicionId: ed.edicionId,
                  tipo: "PATROCINANTE",
                  paquete: ed.paquete,
                })),
              });
            }
          }
          if (esAli && alcanceAli === "REGIONAL") {
            await tx.patrocinanteEdicion.deleteMany({ where: { patrocinanteId: prev.id, tipo: "ALIADO" } });
            if (edsAli.length > 0) {
              await tx.patrocinanteEdicion.createMany({
                data: edsAli.map((ed) => ({
                  patrocinanteId: prev.id,
                  edicionId: ed.edicionId,
                  tipo: "ALIADO",
                  paquete: ed.paquete,
                })),
              });
            }
          }
        } else if (esPat || esAli) {
          const nivelLegado: NivelPatrocinio = esPat ? alcancePat : "ALIADO";
          const orden = await siguienteOrden(tx, esPat ? NIVELES_PRINCIPALES_BD : ["ALIADO"]);
          const nuevo = await tx.patrocinante.create({
            data: {
              empresaId,
              nivel: nivelLegado,
              paquete: paquetePat,
              esPatrocinante: esPat,
              esAliado: esAli,
              aliadoPorParada: esAli && alcanceAli === "REGIONAL",
              paqueteAliado: paqueteAli,
              orden,
            },
            select: { id: true },
          });
          const filas = [
            ...edsPat.map((ed) => ({
              patrocinanteId: nuevo.id,
              edicionId: ed.edicionId,
              tipo: "PATROCINANTE" as const,
              paquete: ed.paquete,
            })),
            ...edsAli.map((ed) => ({
              patrocinanteId: nuevo.id,
              edicionId: ed.edicionId,
              tipo: "ALIADO" as const,
              paquete: ed.paquete,
            })),
          ];
          if (filas.length > 0) {
            await tx.patrocinanteEdicion.createMany({ data: filas });
          }
        }
      }

      await registrar(
        sesion,
        "marca.editar",
        "Empresa",
        empresaId,
        tieneRoles ? { esPatrocinante: esPat, esAliado: esAli } : undefined,
        tx,
      );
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
 * Enciende o apaga una marca en «Patrocinantes» o «Aliados» de forma independiente.
 * Permite estar activa en ambos carruseles a la vez y NUNCA borra el histórico de paradas.
 */
export async function alternarNivelMarca(empresaId: number, grupo: "principal" | "aliado"): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const emp = await db.empresa.findUnique({
      where: { id: empresaId },
      select: { patrocinante: { select: { id: true, esPatrocinante: true, esAliado: true } } },
    });
    if (!emp) return { ok: false, mensaje: "No encontramos esa marca." };
    const p = emp.patrocinante;
    const estabaEncendido = p
      ? grupo === "principal"
        ? p.esPatrocinante
        : p.esAliado
      : false;
    const nuevoValor = !estabaEncendido;

    await db.$transaction(async (tx) => {
      if (p) {
        await tx.patrocinante.update({
          where: { id: p.id },
          data: grupo === "principal" ? { esPatrocinante: nuevoValor } : { esAliado: nuevoValor },
        });
      } else {
        const nivel: NivelPatrocinio = grupo === "principal" ? "CIRCUITO" : "ALIADO";
        const orden = await siguienteOrden(tx, grupo === "principal" ? NIVELES_PRINCIPALES_BD : ["ALIADO"]);
        await tx.patrocinante.create({
          data: {
            empresaId,
            nivel,
            orden,
            esPatrocinante: grupo === "principal",
            esAliado: grupo === "aliado",
          },
        });
      }
      await registrar(sesion, "marca.nivel", "Empresa", empresaId, { grupo, encendido: nuevoValor }, tx);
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
