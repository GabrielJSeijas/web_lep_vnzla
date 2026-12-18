import "server-only";
import type { NivelPatrocinio } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import { TEMPORADA } from "@/lib/constantes";
import { TAGS } from "@/lib/tags";
import { db } from "../db";
import { logo } from "./compartido";

export async function getPatrocinantes(
  nivel?: NivelPatrocinio,
  estadoId?: number,
  edicionId?: number,
) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.patrocinantes, TAGS.portada);
  const filas = await db.patrocinante.findMany({
    where: {
      nivel,
      ediciones: estadoId
        ? { some: { edicionId, edicion: { estadoId, temporada: TEMPORADA } } }
        : undefined,
    },
    orderBy: [{ nivel: "asc" }, { orden: "asc" }],
    select: {
      id: true,
      logoUrl: true,
      empresa: { select: { nombre: true, marca: true, logoUrl: true } },
    },
  });
  return filas.map((p) => logo(p.id, p.empresa, p.logoUrl ?? p.empresa.logoUrl));
}
