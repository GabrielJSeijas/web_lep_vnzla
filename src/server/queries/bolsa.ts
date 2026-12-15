import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/tags";
import { db } from "../db";

/**
 * Publicaciones aprobadas y vigentes. Aquí el contacto es público: su dueño lo
 * aceptó al marcar la casilla de publicar. Es la única consulta pública que lo
 * devuelve (el test de privacidad la trata como excepción).
 * La caducidad se filtra al leer; la caché dura minutos para que no sobreviva.
 */
export async function getBolsaPorEstado(estadoId: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAGS.bolsa);
  return db.publicacionBolsa.findMany({
    where: {
      estadoId,
      aprobada: true,
      aceptaPublicar: true,
      caducaEn: { gt: new Date() },
    },
    orderBy: { creadaEn: "desc" },
    select: {
      id: true,
      tipo: true,
      nombre: true,
      ciudad: true,
      posicion: true,
      nota: true,
      contacto: true,
      categoria: { select: { nombre: true } },
    },
  });
}
