import type { PartidoArmado } from "@/lib/jornadas/armar-torneo-tipos";

export type PartidoEditableLocal = PartidoArmado & { uid: string };

export interface ProgresoLocalArmado {
  grupoPorEquipo: Record<number, string>;
  gruposPorCat: Record<number, string[]>;
  partidos: PartidoEditableLocal[];
  actualizadoEn: string;
}

const PREFIJO = "lep_progreso_armar_torneo:";

function storageSeguro(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function claveProgresoLocal(edicionId: number): string {
  return `${PREFIJO}${edicionId}`;
}

export function leerProgresoLocal(
  edicionId: number,
  storage?: Storage,
): ProgresoLocalArmado | null {
  const s = storageSeguro(storage);
  if (!s) return null;
  try {
    const raw = s.getItem(claveProgresoLocal(edicionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProgresoLocalArmado>;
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
    return parsed as ProgresoLocalArmado;
  } catch {
    return null;
  }
}

export function guardarProgresoLocal(
  edicionId: number,
  progreso: ProgresoLocalArmado,
  storage?: Storage,
): boolean {
  const s = storageSeguro(storage);
  if (!s) return false;
  try {
    s.setItem(claveProgresoLocal(edicionId), JSON.stringify(progreso));
    return true;
  } catch {
    return false;
  }
}

export function limpiarProgresoLocal(
  edicionId: number,
  storage?: Storage,
): void {
  const s = storageSeguro(storage);
  if (!s) return;
  try {
    s.removeItem(claveProgresoLocal(edicionId));
  } catch {
    /* sin localStorage */
  }
}
