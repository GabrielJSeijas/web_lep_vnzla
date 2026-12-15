"use server";

import "server-only";
import type { Resultado } from "@/lib/resultado";
import { erroresPorCampo, esquemaBolsa } from "@/lib/schemas";
import { db } from "../db";
import { calcularCaducidad } from "../services/bolsa";
import { conRespaldo, esBot } from "./comun";

const CONFIRMACION: Resultado = {
  ok: true,
  mensaje: "Publicado. Caduca en 30 días o cuando cierre la parada.",
};

/** La publicación nace sin aprobar: la mesa técnica la revisa antes de mostrarla. */
export async function publicarEnBolsa(datos: unknown): Promise<Resultado> {
  if (esBot(datos)) return CONFIRMACION;

  return conRespaldo(async () => {
    const r = esquemaBolsa.safeParse(datos);
    if (!r.success) return { ok: false, errores: erroresPorCampo(r.error) };
    const d = r.data;

    const [estado, categoria] = await Promise.all([
      db.estado.findUnique({ where: { slug: d.estado }, select: { id: true } }),
      db.categoria.findUnique({ where: { codigo: d.categoria }, select: { id: true } }),
    ]);
    if (!estado) return { ok: false, errores: { estado: "Elige el estado" } };
    if (!categoria) return { ok: false, errores: { categoria: "Elige la categoría" } };

    const proxima = await db.edicion.findFirst({
      where: {
        estadoId: estado.id,
        situacion: { in: ["PROXIMAMENTE", "INSCRIPCIONES_ABIERTAS"] },
        cierreInscripciones: { not: null },
      },
      orderBy: { fechaInicio: "asc" },
      select: { cierreInscripciones: true },
    });

    await db.publicacionBolsa.create({
      data: {
        tipo: d.tipo,
        estadoId: estado.id,
        ciudad: d.ciudad,
        categoriaId: categoria.id,
        posicion: d.posicion,
        nombre: d.nombre,
        nota: d.nota || null,
        contacto: d.contacto,
        aceptaPublicar: d.aceptaPublicar,
        aprobada: false,
        caducaEn: calcularCaducidad(new Date(), proxima?.cierreInscripciones ?? null),
      },
    });
    return CONFIRMACION;
  });
}
