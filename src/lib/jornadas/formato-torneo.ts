// Reglas de formato compartidas entre Caracas y Regiones (INTERIOR).

export type FormatoTorneo = "CARACAS" | "INTERIOR";

export interface OpcionHorario {
  value: string;
  label: string;
}

export const HORARIOS_CARACAS: readonly OpcionHorario[] = [
  { value: "10:30", label: "10:30 am" },
  { value: "14:00", label: "2:00 pm" },
  { value: "17:30", label: "5:30 pm" },
];

export const HORARIOS_INTERIOR: readonly OpcionHorario[] = [
  { value: "17:30", label: "5:30 pm" },
  { value: "20:00", label: "8:00 pm" },
];

export const ETIQUETA_TIEBREAK_DESEMPATE = "TIEBREAK_DESEMPATE";

export function normalizarFormatoTorneo(raw: string | null | undefined): FormatoTorneo {
  return raw === "CARACAS" ? "CARACAS" : "INTERIOR";
}

export function partidosPorSerieDe(formato: string | null | undefined): 2 | 3 {
  return formato === "CARACAS" ? 3 : 2;
}

export function horariosDeFormato(formato: string | null | undefined): readonly OpcionHorario[] {
  return formato === "CARACAS" ? HORARIOS_CARACAS : HORARIOS_INTERIOR;
}
