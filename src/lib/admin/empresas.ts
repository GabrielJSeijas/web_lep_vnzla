// Helpers puros para /admin/empresas y /admin/carruseles.

export type PaquetePatrocinio = "SILVER" | "GOLD" | "PLATINUM";
export type NivelPatrocinio = "CIRCUITO" | "REGIONAL" | "ALIADO";

export const PAQUETES_PATROCINIO: readonly PaquetePatrocinio[] = [
  "SILVER",
  "GOLD",
  "PLATINUM",
] as const;

export const ETIQUETA_PAQUETE: Record<PaquetePatrocinio, string> = {
  SILVER: "Silver",
  GOLD: "Gold",
  PLATINUM: "Platinum",
};

export const CLASE_PAQUETE: Record<PaquetePatrocinio, string> = {
  SILVER: "border-slate-300 bg-slate-100 text-slate-700",
  GOLD: "border-amber-300 bg-amber-50 text-amber-800",
  PLATINUM: "border-[#0f2147]/25 bg-[#0f2147] text-[#c3e72e]",
};

export type EdicionRef = {
  id: number;
  ciudad: string;
  numero: number;
  temporada: number;
};

export type PatrocinanteEdicionEntrada = {
  edicionId: number;
  paquete: PaquetePatrocinio | null;
};

export type PatrocinanteResumen = {
  nivel: NivelPatrocinio;
  paquete: PaquetePatrocinio | null;
  ediciones: {
    edicionId: number;
    paquete: PaquetePatrocinio | null;
    edicion: EdicionRef;
  }[];
};

export function esPaqueteValido(valor: unknown): valor is PaquetePatrocinio {
  return valor === "SILVER" || valor === "GOLD" || valor === "PLATINUM";
}

/** «Lechería · 1.ª» */
export function etiquetaEdicionCorta(e: { ciudad: string; numero: number }): string {
  return `${e.ciudad} · ${e.numero}.ª`;
}

/**
 * Parsea la selección de paradas patrocinadas enviada como JSON desde el formulario.
 * Ignora IDs inválidos, limpia paquetes desconocidos y deduplica por `edicionId`
 * (prevalece la última entrada).
 */
export function parsearPatrocinioEdiciones(crudo: string): PatrocinanteEdicionEntrada[] {
  if (!crudo.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(crudo);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const mapa = new Map<number, PaquetePatrocinio | null>();
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const edicionId = Number((item as { edicionId?: unknown }).edicionId);
    if (!Number.isInteger(edicionId) || edicionId <= 0) continue;
    const pq = (item as { paquete?: unknown }).paquete;
    mapa.set(edicionId, esPaqueteValido(pq) ? pq : null);
  }
  return [...mapa.entries()].map(([edicionId, paquete]) => ({ edicionId, paquete }));
}

export type EtiquetaAlcance = {
  texto: string;
  paquete: PaquetePatrocinio | null;
};

/** Resume alcance y paquete(s) para mostrar de forma compacta en la tabla de /admin/empresas. */
export function resumirAlcance(p: PatrocinanteResumen): EtiquetaAlcance[] {
  if (p.nivel === "ALIADO") {
    if (p.ediciones.length === 0) return [{ texto: "Circuito", paquete: null }];
    return p.ediciones.map((pe) => ({
      texto: etiquetaEdicionCorta(pe.edicion),
      paquete: null,
    }));
  }
  if (p.nivel === "CIRCUITO") {
    return [{ texto: "Circuito", paquete: p.paquete }];
  }
  if (p.ediciones.length === 0) {
    return [{ texto: "Por parada (sin asignar)", paquete: null }];
  }
  return p.ediciones.map((pe) => ({
    texto: etiquetaEdicionCorta(pe.edicion),
    paquete: pe.paquete,
  }));
}
