// Validación de los formularios públicos. La usa el navegador y la puede
// reutilizar el servidor tal cual.
import * as z from "zod";
import { COMO_SUPO, NIVELES_PATROCINIO, SECTORES } from "./constantes";
import { enPalabras } from "./formato";

export const CODIGOS_CATEGORIA = ["7A", "6A", "S11", "M45"] as const;
export const POSICIONES = [
  { valor: "DRIVE", etiqueta: "Drive" },
  { valor: "REVES", etiqueta: "Revés" },
  { valor: "INDISTINTO", etiqueta: "Indistinto" },
] as const;

const texto = (error: string, min = 1) =>
  z.string({ error }).trim().min(min, { error }).max(120, { error: "Es demasiado largo" });
const opcional = (max = 120) =>
  z.string().trim().max(max, { error: "Es demasiado largo" }).optional();
const lista = <const T extends readonly [string, ...string[]]>(valores: T, error: string) =>
  z.enum(valores, { error });
const casilla = (error: string) => z.literal(true, { error });

/** Móvil (4xx) o fijo (2xx) venezolano con código de área: 0412…, +58 412… */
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
  );

const correo = z.email({ error: "Escribe un correo válido" });

/** Campo trampa: las personas no lo ven; si llega lleno es un bot. */
const honeypot = z.string().max(0).optional();

export const esquemaJugador = z.object({
  nombre: texto("Falta el nombre del jugador", 2),
  cedula: z
    .string()
    .transform((v) => v.replace(/[\s.-]/g, "").toUpperCase())
    .pipe(z.string().regex(/^[VE]?\d{5,9}$/, { error: "Revisa la cédula" })),
  categoria: lista(CODIGOS_CATEGORIA, "Elige la categoría"),
  posicion: lista(["DRIVE", "REVES", "INDISTINTO"], "Elige la posición"),
});

/** El mínimo de jugadores depende de la parada elegida. */
export function esquemaPreinscripcion(parada?: {
  minimoJugadores: number;
  formato: "INTERIOR" | "CARACAS";
}) {
  return z.object({
    empresa: texto("Escribe el nombre de tu empresa", 2),
    marca: opcional(),
    sector: lista(SECTORES, "Elige el sector"),
    edicionId: z.coerce.number({ error: "Elige la ciudad" }).int().positive({ error: "Elige la ciudad" }),
    categorias: z
      .array(z.enum(CODIGOS_CATEGORIA))
      .min(1, { error: "Elige al menos una categoría" })
      .max(4),
    contacto: texto("Escribe tu nombre", 2),
    cargo: opcional(),
    whatsapp: telefonoVE,
    correo,
    jugadores: z.array(esquemaJugador).refine(
      (j) => !parada || j.length === 0 || j.length >= parada.minimoJugadores,
      {
        error: parada
          ? `${parada.formato === "CARACAS" ? "En Caracas" : "En el interior"} son mínimo ${enPalabras(parada.minimoJugadores)} jugadores. También puedes dejar la lista en blanco`
          : "Faltan jugadores",
      },
    ),
    comoSupo: z.union([z.literal(""), z.enum(COMO_SUPO)]).optional(),
    aceptaContacto: casilla("Marca la casilla para poder contactarte"),
    sitio_web: honeypot,
  });
}

export const esquemaPatrocinio = z.object({
  empresa: texto("Escribe el nombre de tu empresa", 2),
  sector: lista(SECTORES, "Elige el sector"),
  nombre: texto("Escribe tu nombre", 2),
  cargo: opcional(),
  whatsapp: telefonoVE,
  correo,
  nivel: lista(
    NIVELES_PATROCINIO.map((n) => n.valor) as ["CIRCUITO", "REGIONAL", "ALIADO"],
    "Elige qué te interesa",
  ),
  ciudades: z.array(z.string()).min(1, { error: "Elige al menos una ciudad" }),
  objetivo: opcional(600),
  sitio_web: honeypot,
});

export const esquemaBolsa = z.object({
  tipo: z.enum(["BUSCO_EQUIPO", "BUSCO_JUGADOR"]),
  nombre: texto("Escribe el nombre", 2),
  categoria: lista(CODIGOS_CATEGORIA, "Elige la categoría"),
  posicion: lista(["DRIVE", "REVES", "INDISTINTO"], "Elige la posición"),
  estado: texto("Elige el estado"),
  ciudad: texto("Escribe la ciudad", 2),
  nota: opcional(140),
  contacto: texto("Deja un teléfono o correo para que te escriban", 5),
  aceptaPublicar: casilla("Sin esta casilla no podemos publicarte"),
  sitio_web: honeypot,
});

export const esquemaAviso = z.object({
  correo,
  empresa: opcional(),
  estado: texto("Falta el estado"),
  sitio_web: honeypot,
});

/** { "jugadores.0.nombre": "mensaje" }: el primer error de cada campo. */
export function erroresPorCampo(error: z.ZodError) {
  const errores: Record<string, string> = {};
  for (const i of error.issues) errores[i.path.join(".")] ??= i.message;
  return errores;
}
