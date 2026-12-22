import "server-only";
import type { NivelPatrocinio } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/tags";
import { db } from "../db";
import { logo } from "./compartido";

/** Patrocinantes globales (sin filtro por edición ni sede, acuerdo Sprint 2 / E9). */
export async function getPatrocinantes(
  nivel?: NivelPatrocinio,
  _estadoId?: number,
  _edicionId?: number,
) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.patrocinantes, TAGS.portada);
  void _estadoId;
  void _edicionId;
  const filas = await db.patrocinante.findMany({
    where: nivel ? { nivel } : undefined,
    orderBy: [{ nivel: "asc" }, { orden: "asc" }],
    select: {
      id: true,
      logoUrl: true,
      empresa: { select: { nombre: true, marca: true, logoUrl: true } },
    },
  });
  return filas.map((p) => logo(p.id, p.empresa, p.logoUrl ?? p.empresa.logoUrl));
}
