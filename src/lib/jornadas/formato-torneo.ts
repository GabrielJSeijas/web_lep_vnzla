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

const REGEX_HHMM = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function esHoraBloqueValida(raw: string): boolean {
  return REGEX_HHMM.test(raw.trim());
}

/** "10:30" → "10:30 am", "14:00" → "2:00 pm", "00:15" → "12:15 am". */
export function formatearHoraBloque(hhmm: string): string {
  const limpio = hhmm.trim();
  if (!REGEX_HHMM.test(limpio)) return limpio;
  const [hStr, mStr] = limpio.split(":");
  const h = Number(hStr);
  const sufijo = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${sufijo}`;
}

/** Normaliza y valida una lista de horas de bloques (1 a 6 horas únicas HH:mm ordenadas). */
export function validarHorasBloques(
  horas: string[],
): { ok: true; horas: string[] } | { ok: false; error: string } {
  const limpias = horas.map((h) => h.trim()).filter(Boolean);
  if (limpias.length === 0) {
    return { ok: false, error: "Define al menos un bloque horario." };
  }
  if (limpias.length > 6) {
    return { ok: false, error: "Máximo 6 bloques horarios por jornada." };
  }
  for (const h of limpias) {
    if (!esHoraBloqueValida(h)) {
      return { ok: false, error: `Hora inválida: "${h}". Usa formato 24h HH:mm (ej. 10:30, 14:00).` };
    }
  }
  const unicas = new Set(limpias);
  if (unicas.size !== limpias.length) {
    return { ok: false, error: "No puede haber dos bloques con la misma hora." };
  }
  return { ok: true, horas: [...unicas].sort() };
}

/** Devuelve los bloques configurados por edición; si están vacíos, usa los del formato. */
export function opcionesHorarioDeEdicion(
  formato: string | null | undefined,
  horasBloques?: readonly string[] | null,
): OpcionHorario[] {
  const personalizadas = (horasBloques ?? []).filter((h) => esHoraBloqueValida(h));
  if (personalizadas.length > 0) {
    return [...new Set(personalizadas)]
      .sort()
      .map((value) => ({ value, label: formatearHoraBloque(value) }));
  }
  return [...horariosDeFormato(formato)];
}

/** Calcula el número de cancha (1..N) asignado en orden a cada partido dentro de su bloque (jornada, hora). */
export function calcularCanchasPorPartido(
  partidos: readonly { uid: string; jornada: number; hora: string | null }[],
  horaDefecto: string,
  totalCanchas: number,
): Map<string, { numero: number; excede: boolean }> {
  const contadores = new Map<string, number>();
  const resultado = new Map<string, { numero: number; excede: boolean }>();
  for (const p of partidos) {
    const hora = (p.hora ?? horaDefecto).trim().toLowerCase();
    const key = `${p.jornada}|${hora}`;
    const numero = (contadores.get(key) ?? 0) + 1;
    contadores.set(key, numero);
    resultado.set(p.uid, { numero, excede: numero > totalCanchas });
  }
  return resultado;
}

/** Busca el primer bloque con cancha libre en la jornada, o null si todos están llenos. */
export function primerBloqueLibre(
  partidos: readonly { jornada: number; hora: string | null }[],
  jornada: number,
  opciones: readonly OpcionHorario[],
  horaDefecto: string,
  totalCanchas: number,
): string | null {
  for (const opt of opciones) {
    const usados = partidos.filter(
      (p) =>
        p.jornada === jornada &&
        (p.hora ?? horaDefecto).trim().toLowerCase() === opt.value.trim().toLowerCase(),
    ).length;
    if (usados < totalCanchas) return opt.value;
  }
  return null;
}
