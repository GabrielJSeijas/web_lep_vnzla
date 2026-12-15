"use server";

import "server-only";
import type { Resultado } from "@/lib/resultado";
import { erroresPorCampo, esquemaPatrocinio } from "@/lib/schemas";
import { db } from "../db";
import { enviarCorreo } from "../notificaciones/correo";
import { conRespaldo, esBot } from "./comun";

const CONFIRMACION: Resultado = {
  ok: true,
  mensaje: "Recibido. Te contactamos para armar una propuesta a tu medida.",
};

/** Solicitud de patrocinio. No lleva cifras: las propuestas se arman a mano. */
export async function solicitarPatrocinio(datos: unknown): Promise<Resultado> {
  if (esBot(datos)) return CONFIRMACION;

  return conRespaldo(async () => {
    const r = esquemaPatrocinio.safeParse(datos);
    if (!r.success) return { ok: false, errores: erroresPorCampo(r.error) };
    const d = r.data;

    await db.solicitudPatrocinio.create({
      data: {
        empresa: d.empresa,
        sector: d.sector,
        nombre: d.nombre,
        cargo: d.cargo || null,
        whatsapp: d.whatsapp,
        correo: d.correo,
        nivel: d.nivel,
        ciudades: d.ciudades,
        objetivo: d.objetivo || null,
      },
    });

    const liga = process.env.CORREO_LIGA;
    if (liga) {
      await enviarCorreo({
        para: liga,
        asunto: "Nueva solicitud de patrocinio",
        texto: `Nueva solicitud de patrocinio: ${d.empresa}, ${d.nivel}, ${d.ciudades.join(", ")}, ${d.nombre} ${d.whatsapp}.`,
      });
    }
    return CONFIRMACION;
  });
}
