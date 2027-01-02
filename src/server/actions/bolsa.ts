"use server";

import "server-only";
import type { Resultado } from "@/lib/resultado";
import { TEMPORADA } from "@/lib/constantes";
import { etiquetaEdicion } from "@/lib/formato";
import { erroresPorCampo, esquemaBolsa } from "@/lib/schemas";
import { db } from "../db";
import { calcularCaducidad } from "../services/bolsa";
import { conRespaldo, esBot } from "./comun";

const CONFIRMACION: Resultado = {
  ok: true,
  mensaje: "¡Recibido! Nuestro equipo revisará tu solicitud y se pondrá en contacto.",
};

/** La publicación nace sin aprobar: la mesa técnica la revisa antes de mostrarla. */
export async function publicarEnBolsa(datos: unknown): Promise<Resultado> {
  if (esBot(datos)) return CONFIRMACION;

  return conRespaldo(async () => {
    const r = esquemaBolsa.safeParse(datos);
    if (!r.success) return { ok: false, errores: erroresPorCampo(r.error) };
    const d = r.data;

    const [edicion, categoria] = await Promise.all([
      db.edicion.findFirst({
        // Se aceptan publicaciones mientras la parada no haya terminado (también con inscripciones cerradas o en juego).
        where: { id: d.edicionId, temporada: TEMPORADA, situacion: { not: "FINALIZADA" } },
        select: {
          estadoId: true,
          ciudad: true,
          fechaInicio: true,
          fechaFin: true,
          cierreInscripciones: true,
          sede: { select: { nombre: true } },
        },
      }),
      db.categoria.findUnique({ where: { codigo: d.categoria }, select: { id: true } }),
    ]);
    if (!edicion) return { ok: false, errores: { edicionId: "Elige la edición" } };
    if (!categoria) return { ok: false, errores: { categoria: "Elige la categoría" } };

    await db.publicacionBolsa.create({
      data: {
        tipo: d.tipo,
        estadoId: edicion.estadoId,
        edicionId: d.edicionId,
        // La columna solo se muestra: guarda la edición elegida (ciudad, sede y fechas).
        ciudad: etiquetaEdicion({ ...edicion, estado: { nombre: edicion.ciudad } }),
        categoriaId: categoria.id,
        posicion: d.tipo === "BUSCO_EQUIPO" ? d.posicion : null,
        nombre: d.nombre,
        nota: d.nota || null,
        contacto: `${d.telefono} · ${d.correo}`,
        aceptaPublicar: d.aceptaPublicar,
        aprobada: false,
        caducaEn: calcularCaducidad(new Date(), edicion.cierreInscripciones),
      },
    });
    return CONFIRMACION;
  });
}
