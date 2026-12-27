"use server";

import "server-only";
import { fechaLarga } from "@/lib/formato";
import type { Resultado } from "@/lib/resultado";
import { erroresPorCampo, esquemaAviso, esquemaPreinscripcionV2 } from "@/lib/schemas";
import { db } from "../db";
import { notificarPreinscripcion } from "../notificaciones";
import { cupoLleno, mensajeCupoLleno } from "../services/cupo";
import { reenvioReciente } from "../services/limites";
import { conRespaldo, esBot, origenDe } from "./comun";

const CONFIRMACION = {
  ok: true,
  mensaje: "Listo. Tu equipo quedó inscrito.",
} as const satisfies Resultado;

export async function preinscribir(datos: unknown): Promise<Resultado> {
  if (esBot(datos)) return CONFIRMACION;

  return conRespaldo(async () => {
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

    await db.preinscripcion.create({
      data: {
        edicionId: edicion.id,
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
        // TODO(back): guardar `d.delegadoCargo` (hoy se pide en el formulario y se descarta aquí: falta la columna).
        delegadoNombre: d.delegadoNombre,
        delegadoCorreo: d.delegadoCorreo,
        delegadoTelefono: d.delegadoTelefono,
        delegadoEsCapitan: Boolean(d.delegadoEsCapitan),
        capitanNombre: d.capitanNombre,
        capitanCorreo: d.capitanCorreo,
        capitanTelefono: d.capitanTelefono,
        jugadores: d.jugadores.length ? d.jugadores : undefined,
        comoSupo: d.comoSupo || null,
        aceptaContacto: d.aceptaContacto,
        origen: origenDe(datos),
      },
    });

    // Si el correo falla, la inscripción ya quedó guardada.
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
    return CONFIRMACION;
  });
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
