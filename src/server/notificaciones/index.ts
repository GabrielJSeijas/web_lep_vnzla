import "server-only";
import { db } from "../db";
import { enviarCorreo } from "./correo";
import { avisoInterno, correoAvisoApertura, correoPreinscripcion } from "./plantillas";

export { avisoInterno } from "./plantillas";

type DatosPreinscripcion = {
  empresa: string;
  correo: string;
  contacto: string;
  whatsapp: string;
  categorias: string[];
  ciudad: string;
  inicio: Date;
  fin: Date;
};

/** Confirmación a la empresa y aviso interno a la liga. Nunca lanza. */
export async function notificarPreinscripcion(p: DatosPreinscripcion) {
  const confirmacion = correoPreinscripcion(p);
  await enviarCorreo({ para: p.correo, ...confirmacion });

  const liga = process.env.CORREO_LIGA;
  if (liga) {
    const texto = avisoInterno({
      empresa: p.empresa,
      ciudad: p.ciudad,
      categorias: p.categorias,
      contacto: `${p.contacto} ${p.whatsapp}`,
    });
    await enviarCorreo({ para: liga, asunto: "Nueva preinscripción", texto });
  }
}

/** Al abrir inscripciones: avisa a todos los pendientes y los marca como avisados. */
export async function notificarAperturaEdicion(edicionId: number, ciudad: string) {
  const pendientes = await db.solicitudAviso.findMany({
    where: { edicionId, avisado: false },
    select: { id: true, correo: true },
  });
  const plantilla = correoAvisoApertura(ciudad);
  const enviados: number[] = [];
  for (const s of pendientes) {
    if (await enviarCorreo({ para: s.correo, ...plantilla })) enviados.push(s.id);
  }
  if (enviados.length) {
    await db.solicitudAviso.updateMany({ where: { id: { in: enviados } }, data: { avisado: true } });
  }
  return { pendientes: pendientes.length, enviados: enviados.length };
}
