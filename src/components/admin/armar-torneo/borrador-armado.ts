import type { PartidoArmado } from "@/lib/jornadas/armar-torneo-tipos";

export type PartidoEditableLocal = PartidoArmado & { uid: string };

export interface BorradorArmadoLocal {
  grupoPorEquipo: Record<number, string>;
  gruposPorCat: Record<number, string[]>;
  partidos: PartidoEditableLocal[];
  actualizadoEn: string;
}

const PREFIJO = "lep_borrador_armar_torneo:";

function storageSeguro(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function claveBorradorArmado(edicionId: number): string {
  return `${PREFIJO}${edicionId}`;
}

export function leerBorradorArmado(
  edicionId: number,
  storage?: Storage,
): BorradorArmadoLocal | null {
  const s = storageSeguro(storage);
  if (!s) return null;
  try {
    const raw = s.getItem(claveBorradorArmado(edicionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BorradorArmadoLocal>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.grupoPorEquipo ||
      !parsed.gruposPorCat ||
      !Array.isArray(parsed.partidos) ||
      typeof parsed.actualizadoEn !== "string"
    ) {
      return null;
    }
    return parsed as BorradorArmadoLocal;
  } catch {
    return null;
  }
}

export function guardarBorradorArmado(
  edicionId: number,
  borrador: BorradorArmadoLocal,
  storage?: Storage,
): boolean {
  const s = storageSeguro(storage);
  if (!s) return false;
  try {
    s.setItem(claveBorradorArmado(edicionId), JSON.stringify(borrador));
    return true;
  } catch {
    return false;
  }
}

export function limpiarBorradorArmado(
  edicionId: number,
  storage?: Storage,
): void {
  const s = storageSeguro(storage);
  if (!s) return;
  try {
    s.removeItem(claveBorradorArmado(edicionId));
  } catch {
    /* sin localStorage */
  }
}
