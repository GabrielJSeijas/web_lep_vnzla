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
 * Todas las publicaciones de la bolsa, ya clasificadas en pestañas.
 * TODO(back): filtrar por edición (hoy la bolsa se filtra por estado, no por edición) — ver "Recomendaciones de Backend" en el reporte.
 */
export async function publicacionesBolsa(): Promise<PublicacionVista[]> {
  const ahora = new Date();
  const filas = await db.publicacionBolsa.findMany({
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
