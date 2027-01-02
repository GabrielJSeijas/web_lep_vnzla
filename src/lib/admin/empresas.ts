// Helpers puros para /admin/empresas y /admin/carruseles.

export type PaquetePatrocinio = "SILVER" | "GOLD" | "PLATINUM";
export type NivelPatrocinio = "CIRCUITO" | "REGIONAL" | "ALIADO";
export type TipoRelacionPatrocinio = "PATROCINANTE" | "ALIADO";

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
  esPatrocinante?: boolean;
  esAliado?: boolean;
  aliadoPorParada?: boolean;
  paqueteAliado?: PaquetePatrocinio | null;
  ediciones: {
    edicionId: number;
    tipo?: TipoRelacionPatrocinio;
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

/** Resume alcance y paquete(s) de ambos roles (Patrocinante y/o Aliado) para /admin/empresas. */
export function resumirAlcance(p: PatrocinanteResumen): EtiquetaAlcance[] {
  const tieneFlag = p.esPatrocinante !== undefined || p.esAliado !== undefined;
  const activoPat = tieneFlag ? Boolean(p.esPatrocinante) : p.nivel !== "ALIADO";
  const activoAli = tieneFlag ? Boolean(p.esAliado) : p.nivel === "ALIADO";
  const resultado: EtiquetaAlcance[] = [];

  const ambos = activoPat && activoAli;
  const prefPat = ambos ? "Patroc.: " : "";
  const prefAli = ambos ? "Aliado: " : "";

  if (activoPat) {
    const edsPat = p.ediciones.filter((pe) => (pe.tipo ?? (p.nivel === "ALIADO" ? "ALIADO" : "PATROCINANTE")) === "PATROCINANTE");
    if (p.nivel === "REGIONAL") {
      if (edsPat.length === 0) {
        resultado.push({ texto: `${prefPat}Por parada (sin asignar)`, paquete: null });
      } else {
        for (const pe of edsPat) {
          resultado.push({
            texto: `${prefPat}${etiquetaEdicionCorta(pe.edicion)}`,
            paquete: pe.paquete,
          });
        }
      }
    } else {
      resultado.push({ texto: `${prefPat}Circuito`, paquete: p.paquete });
    }
  }

  if (activoAli) {
    const edsAli = p.ediciones.filter((pe) => (pe.tipo ?? (p.nivel === "ALIADO" ? "ALIADO" : "PATROCINANTE")) === "ALIADO");
    if (p.aliadoPorParada) {
      if (edsAli.length === 0) {
        resultado.push({ texto: `${prefAli}Por parada (sin asignar)`, paquete: null });
      } else {
        for (const pe of edsAli) {
          resultado.push({
            texto: `${prefAli}${etiquetaEdicionCorta(pe.edicion)}`,
            paquete: pe.paquete,
          });
        }
      }
    } else {
      resultado.push({
        texto: `${prefAli}Circuito`,
        paquete: p.paqueteAliado ?? null,
      });
    }
  }

  return resultado;
}
