import * as z from "zod";
import { COMO_SUPO, NIVELES_PATROCINIO, SECTORES } from "../constantes";
import { enPalabras } from "../formato";
import {
  casilla, cedulaVE, CODIGOS_CATEGORIA, correo, honeypot, lista, opcional, telefonoVE, texto,
} from "./comunes";

export const esquemaJugador = z.object({
  nombre: texto("Falta el nombre del jugador", 2),
  cedula: cedulaVE,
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
  edicionId: z.coerce.number().int().positive().optional(),
  sitio_web: honeypot,
});
