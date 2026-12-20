import "server-only";
import { db } from "../../db";

export type PublicacionVista = {
  id: number;
  tipo: "BUSCO_EQUIPO" | "BUSCO_JUGADOR";
  nombre: string;
  ubicacion: string;
  categoria: string;
  posicion: string | null;
  nota: string | null;
  contacto: string;
  pestana: "revisar" | "publicadas" | "caducadas";
  enviada: string;
  caduca: string;
};

/**
 * Publicaciones de la bolsa, clasificadas en pestañas.
 * Si se indica `edicionId`, filtra por esa edición con fallback seguro a `estadoId`
 * para filas históricas que todavía tengan `edicionId = null`.
 */
export async function publicacionesBolsa(filtro?: {
  edicionId?: number;
  estadoId?: number;
}): Promise<PublicacionVista[]> {
  const ahora = new Date();
  const where = filtro?.edicionId
    ? {
        OR: [
          { edicionId: filtro.edicionId },
          ...(filtro.estadoId ? [{ edicionId: null, estadoId: filtro.estadoId }] : []),
        ],
      }
    : filtro?.estadoId
      ? { estadoId: filtro.estadoId }
      : undefined;

  const filas = await db.publicacionBolsa.findMany({
    where,
    orderBy: { creadaEn: "desc" },
    take: 300,
    include: { estado: { select: { nombre: true } }, categoria: { select: { nombre: true } } },
  });
  return filas.map((b) => ({
    id: b.id,
    tipo: b.tipo,
    nombre: b.nombre,
    ubicacion: `${b.ciudad}, ${b.estado.nombre}`,
    categoria: b.categoria.nombre,
    posicion: b.posicion,
    nota: b.nota,
    contacto: b.contacto,
    pestana: b.caducaEn <= ahora ? "caducadas" : b.aprobada ? "publicadas" : "revisar",
    enviada: b.creadaEn.toISOString(),
    caduca: b.caducaEn.toISOString(),
  }));
}
