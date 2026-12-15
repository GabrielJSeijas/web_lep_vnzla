// Piezas comunes de los esquemas. Las usan el navegador y el servidor.
import * as z from "zod";

export const CODIGOS_CATEGORIA = ["7A", "6A", "S11", "M45"] as const;
export const POSICIONES = [
  { valor: "DRIVE", etiqueta: "Drive" },
  { valor: "REVES", etiqueta: "Revés" },
  { valor: "INDISTINTO", etiqueta: "Indistinto" },
] as const;

export const texto = (error: string, min = 1) =>
  z.string({ error }).trim().min(min, { error }).max(120, { error: "Es demasiado largo" });

export const opcional = (max = 120) =>
  z.string().trim().max(max, { error: "Es demasiado largo" }).optional();

export const lista = <const T extends readonly [string, ...string[]]>(valores: T, error: string) =>
  z.enum(valores, { error });

export const casilla = (error: string) => z.literal(true, { error });

/** Móvil (4xx) o fijo (2xx) venezolano con código de área. Sale como +58… */
export const telefonoVE = z
  .string()
  .transform((v) => v.replace(/[\s().-]/g, ""))
  .pipe(
    z.string().regex(/^(?:\+?58|0)[24]\d{9}$/, {
      error: (i) =>
        i.input === ""
          ? "Falta tu WhatsApp para poder escribirte"
          : "Escríbelo con código de área, por ejemplo 0414-1234567",
    }),
  )
  .transform((v) => `+58${v.replace(/^(?:\+?58|0)/, "")}`);

/** V o E y de 5 a 9 dígitos; si no trae letra se toma como V. Sale como V12345678. */
export const cedulaVE = z
  .string()
  .transform((v) => v.replace(/[\s.-]/g, "").toUpperCase())
  .pipe(z.string().regex(/^[VE]?\d{5,9}$/, { error: "Revisa la cédula" }))
  .transform((v) => (/^\d/.test(v) ? `V${v}` : v));

export const correo = z.email({ error: "Escribe un correo válido" });

/** Campo trampa: las personas no lo ven; si llega lleno es un bot. */
export const honeypot = z.string().max(0).optional();

/** { "jugadores.0.nombre": "mensaje" }: el primer error de cada campo. */
export function erroresPorCampo(error: z.ZodError) {
  const errores: Record<string, string> = {};
  for (const i of error.issues) errores[i.path.join(".")] ??= i.message;
  return errores;
}
