// Restricciones suaves de entrada (DEC-10). Quitan lo que nunca puede ser parte
// del dato, sin bloquear formatos legítimos: el teléfono admite +58, espacios,
// guiones y paréntesis. La normalización y la validación final siguen en el
// servidor (src/lib/schemas/comunes.ts).

export type Filtro = "telefono" | "cedula" | "entero" | "decimal" | "usuario" | "slug" | "letra";

const funciones: Record<Filtro, (v: string) => string> = {
  /** Dígitos, espacios, paréntesis, punto, guion y un + solo al inicio. */
  telefono: (v) => v.replace(/[^\d+\s().-]/g, "").replace(/(?!^)\+/g, ""),

  /** Dígitos, puntos y guiones; una V o E solo al inicio. */
  cedula: (v) =>
    v
      .toUpperCase()
      .replace(/[^\dVE.\-\s]/g, "")
      .replace(/(?<!^\s*)[VE]/g, ""),

  /** Solo dígitos: jornada, orden, cupos, marcadores. */
  entero: (v) => v.replace(/\D/g, ""),

  /** Dígitos con un punto decimal (la coma se toma como punto) y un - solo al inicio. */
  decimal: (v) => {
    const limpio = v.replace(",", ".").replace(/[^\d.-]/g, "").replace(/(?!^)-/g, "");
    const i = limpio.indexOf(".");
    return i === -1 ? limpio : limpio.slice(0, i + 1) + limpio.slice(i + 1).replace(/\./g, "");
  },

  /** Usuario: minúsculas, números, punto, guion y guion bajo. */
  usuario: (v) => v.toLowerCase().replace(/[^a-z0-9._-]/g, ""),

  /** Enlace de una sede: minúsculas, números y guiones. */
  slug: (v) => v.toLowerCase().replace(/[^a-z0-9-]/g, ""),

  /** Una letra mayúscula (la letra del equipo: A, B, C…). */
  letra: (v) => v.toUpperCase().replace(/[^A-Z]/g, ""),
};

export const aplicarFiltro = (filtro: Filtro, valor: string) => funciones[filtro](valor);

/** Atributos HTML que acompañan a cada filtro. Quien usa el campo puede sobrescribirlos. */
export const ATRIBUTOS_FILTRO: Record<Filtro, Record<string, string | number | boolean>> = {
  telefono: { type: "tel", inputMode: "tel", maxLength: 20 },
  cedula: { type: "text", inputMode: "numeric", maxLength: 14 },
  entero: { type: "text", inputMode: "numeric", pattern: "[0-9]*" },
  decimal: { type: "text", inputMode: "decimal" },
  usuario: { type: "text", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, maxLength: 60 },
  slug: { type: "text", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, maxLength: 60 },
  letra: { type: "text", autoCapitalize: "characters", maxLength: 1 },
};
