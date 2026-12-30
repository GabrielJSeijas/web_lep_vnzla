import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { db } from "../../db";
import { TEMPORADA } from "@/lib/constantes";

export type EdicionVista = {
  id: number;
  ciudad: string;
  estado: string;
  numero: number;
  situacion:
    | "PROXIMAMENTE"
    | "INSCRIPCIONES_ABIERTAS"
    | "INSCRIPCIONES_CERRADAS"
    | "EN_JUEGO"
    | "FINALIZADA";
  fechaInicio: string;
  fechaFin: string;
  sede: string | null;
  sedeLogoUrl: string | null;
  equipos: number;
  cupo: number | null;
  categorias: string[];
};

function resolverLogoSede(sede: { slug: string; logoUrl: string | null } | null): string | null {
  if (!sede) return null;
  if (sede.logoUrl) return sede.logoUrl;
  const rutaLocal = `/logos/sedes/${sede.slug}.png`;
  return existsSync(join(process.cwd(), "public", rutaLocal)) ? rutaLocal : null;
}

export async function edicionesDelCircuito(): Promise<EdicionVista[]> {
  const filas = await db.edicion.findMany({
    where: { temporada: TEMPORADA },
    orderBy: { fechaInicio: "asc" },
    include: {
      estado: { select: { nombre: true } },
      sede: { select: { nombre: true, slug: true, logoUrl: true } },
      categorias: { select: { categoria: { select: { codigo: true } } } },
      _count: { select: { equipos: { where: { situacion: "APROBADO" } } } },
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
    sedeLogoUrl: resolverLogoSede(e.sede),
    equipos: e._count.equipos,
    cupo: e.cupoEquipos,
    categorias: e.categorias.map((c) => c.categoria.codigo).sort(),
  }));
}
