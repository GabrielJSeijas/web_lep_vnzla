"use server";

import "server-only";
import { z } from "zod";
import { claveAleatoria, usuarioSugerido } from "@/lib/admin/credenciales";
import { VALORES_NIVEL_PADEL } from "@/lib/equipo/preinscripcion";
import { fechaLarga, nombreEquipo } from "@/lib/formato";
import type { Resultado } from "@/lib/resultado";
import { erroresPorCampo, esquemaAviso, esquemaPreinscripcionV2 } from "@/lib/schemas";
import { TAGS } from "@/lib/tags";
import { revalidateTag } from "next/cache";
import { hashearClave } from "../auth/login";
import { firmarSesion, guardarCookie, leerCookie } from "../auth/sesion";
import { db } from "../db";
import { notificarPreinscripcion } from "../notificaciones";
import { cupoLleno, mensajeCupoLleno } from "../services/cupo";
import { necesitaPromoverPrimero, normalizarNombre, siguienteSufijo } from "../services/empresas";
import { reenvioReciente } from "../services/limites";
import { conRespaldo, esBot, origenDe } from "./comun";

export type CredencialPreinscripcion = {
  equipoId: number;
  equipo: string;
  categoria: string;
  usuario: string;
  clave: string;
};

export type ResultadoPreinscripcion =
  | {
      ok: true;
      mensaje: string;
      credenciales?: CredencialPreinscripcion;
      sesionIniciada?: boolean;
    }
  | Extract<Resultado, { ok: false }>;

const CONFIRMACION: ResultadoPreinscripcion = {
  ok: true,
  mensaje: "Listo. Tu equipo quedó inscrito.",
};

// Campos opcionales de S0/S0b leídos sin chocar con `publicos.ts` (G5 de Gabriel).
const esquemaExtrasPreinscripcion = z.object({
  delegadoCargo: z.string().trim().max(120).optional(),
  logoUrl: z.string().trim().max(500).optional(),
  logoOriginalUrl: z.string().trim().max(500).optional(),
  jugadores: z
    .array(
      z.object({
        categoriaFederacion: z.enum(VALORES_NIVEL_PADEL).nullable().optional(),
      }),
    )
    .optional(),
});

function esUrlSeguraLogo(url: string | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("/uploads/") && !url.includes("..")) return url;
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export async function preinscribir(datos: unknown): Promise<ResultadoPreinscripcion> {
  if (esBot(datos)) return CONFIRMACION;

  return conRespaldo(async (): Promise<ResultadoPreinscripcion> => {
    const crudo = datos as { edicionId?: unknown };
    const edicionId = Number(crudo?.edicionId);
    const edicion = Number.isInteger(edicionId)
      ? await db.edicion.findUnique({
          where: { id: edicionId },
          select: {
            id: true, ciudad: true, fechaInicio: true, fechaFin: true, situacion: true,
            formato: true, minimoJugadores: true, cupoEquipos: true, estadoId: true,
            _count: { select: { equipos: { where: { situacion: "APROBADO" } } } },
          },
        })
      : null;

    const r = esquemaPreinscripcionV2().safeParse(datos);
    if (!r.success) return { ok: false, errores: erroresPorCampo(r.error) };
    if (!edicion) return { ok: false, errores: { edicionId: "Elige la ciudad" } };

    if (edicion.situacion !== "INSCRIPCIONES_ABIERTAS") {
      return {
        ok: false,
        codigo: "CERRADA",
        mensaje:
          edicion.situacion === "PROXIMAMENTE"
            ? `Las inscripciones de ${edicion.ciudad} aún no están abiertas. Déjanos tu correo y te avisamos cuando abran.`
            : `Las inscripciones de ${edicion.ciudad} ya cerraron. Déjanos tu correo y te avisamos de la próxima.`,
      };
    }

    if (cupoLleno(edicion.cupoEquipos, edicion._count.equipos)) {
      const siguiente = await db.edicion.findFirst({
        where: { fechaInicio: { gt: edicion.fechaFin }, situacion: { in: ["PROXIMAMENTE", "INSCRIPCIONES_ABIERTAS"] } },
        orderBy: { fechaInicio: "asc" },
        select: { ciudad: true, fechaInicio: true },
      });
      return {
        ok: false,
        codigo: "CUPO",
        mensaje: mensajeCupoLleno(
          siguiente && { ciudad: siguiente.ciudad, fecha: fechaLarga(siguiente.fechaInicio) },
        ),
      };
    }

    const d = r.data;
    if (await reenvioReciente(edicion.id, d.whatsapp, d.correo)) {
      return {
        ok: false,
        codigo: "LIMITE",
        mensaje: "Ya recibimos tu inscripción hace un momento. Si necesitas cambiar algo, escríbenos por WhatsApp.",
      };
    }

    const extrasParsed = esquemaExtrasPreinscripcion.safeParse(datos);
    const extras = extrasParsed.success ? extrasParsed.data : {};
    const delegadoCargo = extras.delegadoCargo || d.delegadoCargo || null;
    const logoUrl = esUrlSeguraLogo(extras.logoUrl);
    const logoOriginalUrl = esUrlSeguraLogo(extras.logoOriginalUrl);

    const categoriasDb = await db.categoria.findMany({
      where: { codigo: { in: d.categorias } },
      select: { id: true, codigo: true },
    });
    const categoriaPrincipal = categoriasDb[0];
    if (!categoriaPrincipal) {
      return { ok: false, errores: { categorias: "Elige una categoría válida" } };
    }

    const clave = claveAleatoria(12);
    const passwordHash = await hashearClave(clave);

    const { credenciales, usuarioSesion } = await db.$transaction(async (tx) => {
      const empresasExistentes = await tx.empresa.findMany({
        select: { id: true, nombre: true, marca: true },
      });
      const nombreNorm = normalizarNombre(d.empresa);
      const exacta = empresasExistentes.find((e) => normalizarNombre(e.nombre) === nombreNorm);

      const empresa = exacta
        ? { id: exacta.id, nombre: exacta.nombre, marca: exacta.marca }
        : await tx.empresa.create({
            data: {
              nombre: d.empresa,
              marca: d.marca || null,
              sector: d.sector,
              logoUrl,
              contacto: d.contacto,
              whatsapp: d.whatsapp,
              correo: d.correo,
            },
            select: { id: true, nombre: true, marca: true },
          });

      const previos = await tx.equipo.findMany({
        where: {
          edicionId: edicion.id,
          categoriaId: categoriaPrincipal.id,
          empresaId: empresa.id,
          situacion: { not: "RETIRADO" },
        },
        select: { id: true, sufijo: true },
      });
      const sufijos = previos.map((p) => p.sufijo);
      if (necesitaPromoverPrimero(sufijos)) {
        await tx.equipo.update({ where: { id: previos[0].id }, data: { sufijo: "A" } });
      }
      const sufijo = siguienteSufijo(sufijos);

      const base = usuarioSugerido({
        marca: empresa.marca,
        empresa: empresa.nombre,
        sufijo,
        categoria: categoriaPrincipal.codigo,
      });
      let usuarioElegido: string | null = null;
      for (let intento = 0; intento < 20; intento++) {
        const candidato = intento === 0 ? base : `${base}-${intento + 1}`;
        const existe = await tx.usuario.findUnique({ where: { usuario: candidato }, select: { id: true } });
        if (!existe) {
          usuarioElegido = candidato;
          break;
        }
      }
      if (!usuarioElegido) {
        throw new Error("No pudimos generar un usuario único para este equipo.");
      }

      const u = await tx.usuario.create({
        data: {
          usuario: usuarioElegido,
          passwordHash,
          rol: "EQUIPO",
          correo: d.correo || null,
        },
        select: { id: true, usuario: true, rol: true, tokenVersion: true },
      });

      const equipo = await tx.equipo.create({
        data: {
          empresaId: empresa.id,
          edicionId: edicion.id,
          categoriaId: categoriaPrincipal.id,
          sufijo,
          capitan: d.capitanNombre || d.contacto,
          logoUrl,
          logoOriginalUrl,
          situacion: "PREINSCRITO",
          usuarioId: u.id,
        },
        select: { id: true, sufijo: true },
      });

      for (let idx = 0; idx < d.jugadores.length; idx++) {
        const j = d.jugadores[idx];
        const catFed = extras.jugadores?.[idx]?.categoriaFederacion ?? null;
        await tx.jugador.create({
          data: {
            equipoId: equipo.id,
            nombre: j.nombre,
            apellido: j.apellido || null,
            cedula: j.cedula?.trim() || null,
            fechaNacimiento: j.fechaNacimiento ? new Date(`${j.fechaNacimiento}T00:00:00.000Z`) : null,
            celular: j.celular || null,
            correo: j.correo || null,
            instagram: j.instagram || null,
            categoriaDeclaradaId: categoriaPrincipal.id,
            categoriaFederacion: catFed,
            estado: "PENDIENTE",
          },
        });
      }

      await tx.preinscripcion.create({
        data: {
          edicionId: edicion.id,
          empresaId: empresa.id,
          equipoId: equipo.id,
          empresa: d.empresa,
          marca: d.marca || null,
          sector: d.sector,
          categorias: d.categorias,
          contacto: d.contacto,
          cargo: d.cargo || null,
          whatsapp: d.whatsapp,
          correo: d.correo,
          instagramEmpresa: d.instagramEmpresa || null,
          facturacionRazonSocial: d.facturacionRazonSocial,
          facturacionRif: d.facturacionRif,
          facturacionDireccion: d.facturacionDireccion,
          facturacionNombre: d.facturacionNombre,
          facturacionApellido: d.facturacionApellido,
          facturacionTelefono: d.facturacionTelefono,
          delegadoNombre: d.delegadoNombre,
          delegadoCargo,
          delegadoCorreo: d.delegadoCorreo,
          delegadoTelefono: d.delegadoTelefono,
          delegadoEsCapitan: Boolean(d.delegadoEsCapitan),
          capitanNombre: d.capitanNombre,
          capitanCorreo: d.capitanCorreo,
          capitanTelefono: d.capitanTelefono,
          logoUrl,
          logoOriginalUrl,
          jugadores: d.jugadores.length ? d.jugadores : undefined,
          comoSupo: d.comoSupo || null,
          aceptaContacto: d.aceptaContacto,
          origen: origenDe(datos),
        },
      });

      return {
        credenciales: {
          equipoId: equipo.id,
          equipo: nombreEquipo({ empresa, sufijo: equipo.sufijo }),
          categoria: categoriaPrincipal.codigo,
          usuario: u.usuario,
          clave,
        } satisfies CredencialPreinscripcion,
        usuarioSesion: u,
      };
    });

    // No pisar una sesión activa de ADMIN o MESA_TECNICA si están probando el formulario.
    const sesionActual = await leerCookie();
    let sesionIniciada = false;
    if (!sesionActual || (sesionActual.rol !== "ADMIN" && sesionActual.rol !== "MESA_TECNICA")) {
      const token = await firmarSesion({
        id: usuarioSesion.id,
        rol: usuarioSesion.rol,
        tokenVersion: usuarioSesion.tokenVersion,
      });
      await guardarCookie(token);
      sesionIniciada = true;
    }

    revalidateTag(TAGS.ediciones, "max");
    revalidateTag(TAGS.edicion(edicion.id), "max");

    // Si el correo falla, la inscripción y las credenciales ya quedaron guardadas.
    await notificarPreinscripcion({
      empresa: d.empresa,
      correo: d.correo,
      contacto: d.contacto,
      whatsapp: d.whatsapp,
      categorias: d.categorias,
      ciudad: edicion.ciudad,
      inicio: edicion.fechaInicio,
      fin: edicion.fechaFin,
    });

    return {
      ok: true,
      mensaje:
        "Listo. Tu equipo quedó preinscrito. Guarda estas credenciales porque la clave no se volverá a mostrar; desde tu panel podrás completar los datos que falten.",
      credenciales,
      sesionIniciada,
    };
  }) as Promise<ResultadoPreinscripcion>;
}

/** «Notifícame cuando abran». Sin duplicados: mismo correo y misma edición. */
export async function pedirAviso(datos: unknown): Promise<Resultado> {
  const exito: Resultado = { ok: true };
  if (esBot(datos)) return exito;

  return conRespaldo(async () => {
    const r = esquemaAviso.safeParse(datos);
    if (!r.success) return { ok: false, errores: erroresPorCampo(r.error) };

    const estado = await db.estado.findUnique({ where: { slug: r.data.estado }, select: { id: true } });
    if (!estado) return { ok: false, errores: { estado: "No encontramos ese estado" } };

    // La parada que todavía no ha terminado, la más cercana de ese estado.
    const edicion =
      (r.data.edicionId
        ? await db.edicion.findFirst({ where: { id: r.data.edicionId, estadoId: estado.id }, select: { id: true } })
        : null) ??
      (await db.edicion.findFirst({
        where: { estadoId: estado.id, situacion: { in: ["PROXIMAMENTE", "INSCRIPCIONES_ABIERTAS"] } },
        orderBy: { fechaInicio: "asc" },
        select: { id: true },
      }));

    const correo = r.data.correo.toLowerCase();
    const yaEsta = await db.solicitudAviso.findFirst({
      where: { correo, estadoId: estado.id, edicionId: edicion?.id ?? null },
      select: { id: true },
    });
    if (!yaEsta) {
      await db.solicitudAviso.create({
        data: { correo, empresa: r.data.empresa || null, estadoId: estado.id, edicionId: edicion?.id ?? null },
      });
    }
    return exito;
  });
}
