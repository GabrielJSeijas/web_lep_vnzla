import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { logo, type Logo } from "../../queries/compartido";

/**
 * Patrocinantes del home por jerarquía: Patrocinantes → Aliados.
 * Una misma empresa puede aparecer en ambos carruseles simultáneamente.
 * Orden dentro de cada fila: alfabético (acuerdo con Tony 02-01).
 */
export async function marcasPorJerarquia(): Promise<Record<"principales" | "aliados", Logo[]>> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.patrocinantes, TAGS.portada);
  const filas = await db.patrocinante.findMany({
    where: { OR: [{ esPatrocinante: true }, { esAliado: true }] },
    select: {
      id: true,
      esPatrocinante: true,
      esAliado: true,
      logoUrl: true,
      empresa: { select: { nombre: true, marca: true, logoUrl: true } },
    },
  });

  const ordenar = (lista: Logo[]) => [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const principales: Logo[] = [];
  const aliados: Logo[] = [];
  for (const p of filas) {
    const l = logo(p.id, p.empresa, p.logoUrl ?? p.empresa.logoUrl);
    if (p.esPatrocinante) principales.push(l);
    if (p.esAliado) aliados.push(l);
  }
  return { principales: ordenar(principales), aliados: ordenar(aliados) };
}
