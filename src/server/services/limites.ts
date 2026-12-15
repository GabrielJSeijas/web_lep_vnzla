import "server-only";
import { db } from "../db";

/** Mismo contacto y misma edición en menos de 2 minutos: se frena el reenvío. */
export async function reenvioReciente(edicionId: number, whatsapp: string, correo: string) {
  const desde = new Date(Date.now() - 2 * 60_000);
  const previa = await db.preinscripcion.findFirst({
    where: { edicionId, creadaEn: { gte: desde }, OR: [{ whatsapp }, { correo }] },
    select: { id: true },
  });
  return previa !== null;
}
