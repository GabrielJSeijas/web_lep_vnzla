import "server-only";
import type { EtapaWeb } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/tags";
import { db } from "../db";

export type ConfigWeb = { etapa: EtapaWeb };

/** Valores si la fila no existe (producción corre `migrate deploy`, no el seed). */
export const CONFIG_POR_DEFECTO: ConfigWeb = { etapa: "PRE_LEP" };

/**
 * Etapa de la web. Se cachea por etiqueta y no lee cookies: las páginas
 * públicas pueden seguir siendo estáticas.
 */
export async function obtenerConfigWeb(): Promise<ConfigWeb> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.config);
  const fila = await db.configuracionWeb.findUnique({
    where: { id: 1 },
    select: { etapa: true },
  });
  return fila ?? CONFIG_POR_DEFECTO;
}
