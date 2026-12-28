import "server-only";
import { db } from "../../db";
import { TEMPORADA } from "@/lib/constantes";

export type EdicionVista = {
  id: number;
  ciudad: string;
  estado: string;
  numero: number;
  situacion: "PROXIMAMENTE" | "INSCRIPCIONES_ABIERTAS" | "EN_JUEGO" | "FINALIZADA";
  fechaInicio: string;
  fechaFin: string;
  sede: string | null;
  equipos: number;
  cupo: number | null;
  nuevas: number;
  categorias: string[];
};

export async function edicionesDelCircuito(): Promise<EdicionVista[]> {
  const filas = await db.edicion.findMany({
    where: { temporada: TEMPORADA },
    orderBy: { fechaInicio: "asc" },
    include: {
      estado: { select: { nombre: true } },
      sede: { select: { nombre: true } },
      categorias: { select: { categoria: { select: { codigo: true } } } },
      _count: { select: { equipos: { where: { situacion: "APROBADO" } }, preinscripciones: { where: { situacion: "NUEVA" } } } },
    },
  });
  return filas.map((e) => ({
    id: e.id,
    ciudad: e.ciudad,
    estado: e.estado.nombre,
    numero: e.numero,
    situacion: e.situacion,
    fechaInicio: e.fechaInicio.toISOString(),
    fechaFin: e.fechaFin.toISOString(),
    sede: e.sede?.nombre ?? null,
    equipos: e._count.equipos,
    cupo: e.cupoEquipos,
    nuevas: e._count.preinscripciones,
    categorias: e.categorias.map((c) => c.categoria.codigo).sort(),
  }));
}
