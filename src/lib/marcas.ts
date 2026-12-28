import type { NivelPatrocinio } from "@prisma/client";

/**
 * Correspondencia entre el nivel de `Patrocinante` y el carrusel del home.
 * TODO(confirmar): D-1/D-2 y S5. Hoy el nivel tiene CIRCUITO, REGIONAL y ALIADO; aquí
 * CIRCUITO y REGIONAL van como «principales» y ALIADO como «aliados». Se cambia solo en esta constante.
 */
export const NIVELES_PRINCIPALES: readonly NivelPatrocinio[] = ["CIRCUITO", "REGIONAL"];
export const NIVELES_ALIADOS: readonly NivelPatrocinio[] = ["ALIADO"];

export type NivelMarca = "principales" | "aliados";

export function jerarquiaDe(nivel: NivelPatrocinio): NivelMarca | null {
  if (NIVELES_PRINCIPALES.includes(nivel)) return "principales";
  if (NIVELES_ALIADOS.includes(nivel)) return "aliados";
  return null;
}

/** Reparte patrocinantes en sus carruseles, conservando el orden recibido. */
export function agruparMarcas<T extends { nivel: NivelPatrocinio }>(filas: readonly T[]): Record<NivelMarca, T[]> {
  const r: Record<NivelMarca, T[]> = { principales: [], aliados: [] };
  for (const f of filas) {
    const g = jerarquiaDe(f.nivel);
    if (g) r[g].push(f);
  }
  return r;
}
