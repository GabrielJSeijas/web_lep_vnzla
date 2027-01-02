import "server-only";
import { db } from "../../db";

export type PublicacionVista = {
  id: number;
  tipo: "BUSCO_EQUIPO" | "BUSCO_JUGADOR";
  nombre: string;
  ubicacion: string;
  edicion: string;
  categoria: string;
  posicion: string | null;
  nota: string | null;
  contacto: string;
  pestana: "pendientes" | "atendidas";
  enviada: string;
};

/**
 * Solicitudes de refuerzos enviadas desde /refuerzos.
 * Solo se gestionan en /admin/refuerzos (no se publican en la web).
 */
export async function publicacionesBolsa(filtro?: {
  edicionId?: number;
  estadoId?: number;
}): Promise<PublicacionVista[]> {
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
    include: {
      estado: { select: { nombre: true } },
      categoria: { select: { nombre: true } },
      edicion: { select: { ciudad: true, numero: true, temporada: true } },
    },
  });
  return filas.map((b) => ({
    id: b.id,
    tipo: b.tipo,
    nombre: b.nombre,
    ubicacion: `${b.ciudad}, ${b.estado.nombre}`,
    edicion: b.edicion
      ? `${b.edicion.ciudad} · ${b.edicion.numero}.ª (${b.edicion.temporada})`
      : `${b.estado.nombre} (sin edición)`,
    categoria: b.categoria.nombre,
    posicion: b.posicion,
    nota: b.nota,
    contacto: b.contacto,
    pestana: b.aprobada ? "atendidas" : "pendientes",
    enviada: b.creadaEn.toISOString(),
  }));
}
