import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { agruparMarcas } from "@/lib/marcas";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { logo, type Logo } from "../../queries/compartido";

/** Patrocinantes del home por jerarquía (globales, sin vínculo por edición). */
export async function marcasPorJerarquia(): Promise<Record<"principales" | "aliados", Logo[]>> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.patrocinantes, TAGS.portada);
  const filas = await db.patrocinante.findMany({
    orderBy: [{ nivel: "asc" }, { orden: "asc" }],
    select: { id: true, nivel: true, logoUrl: true, empresa: { select: { nombre: true, marca: true, logoUrl: true } } },
  });
  const g = agruparMarcas(filas);
  const aLogos = (l: typeof filas) => l.map((p) => logo(p.id, p.empresa, p.logoUrl ?? p.empresa.logoUrl));
  return { principales: aLogos(g.principales), aliados: aLogos(g.aliados) };
}
