import * as z from "zod";
import { COMO_SUPO, NIVELES_PATROCINIO, SECTORES } from "../constantes";
import {
  casilla, cedulaVE, CODIGOS_CATEGORIA, correo, honeypot, lista, opcional, telefonoVE, texto,
} from "./comunes";

export const esquemaJugador = z.object({
  nombre: texto("Falta el nombre del jugador", 2),
  cedula: cedulaVE,
  categoria: lista(CODIGOS_CATEGORIA, "Elige la categoría"),
  // La posición ya no se pide en la preinscripción; si llega de un envío anterior se conserva.
  posicion: z.enum(["DRIVE", "REVES", "INDISTINTO"]).optional(),
});

/**
 * Preinscripción. Para enviar no hay mínimo de jugadores (ni se pide ni se
 * muestra): el mínimo se exige al aprobar, en el panel.
 */
export function esquemaPreinscripcion() {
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
    jugadores: z.array(esquemaJugador),
    comoSupo: z.union([z.literal(""), z.enum(COMO_SUPO)]).optional(),
    aceptaContacto: casilla("Marca la casilla para poder contactarte"),
    sitio_web: honeypot,
  });
}

/** Jugador de la planilla nueva: nombre y apellido por separado, celular, correo e Instagram. */
export const esquemaJugadorV2 = z.object({
  nombre: texto("Falta el nombre del jugador", 2),
  apellido: texto("Falta el apellido del jugador", 2),
  cedula: cedulaVE,
  categoria: lista(CODIGOS_CATEGORIA, "Elige la categoría"),
  celular: telefonoVE,
  correo,
  // TODO(confirmar): D-8, si se pide el Instagram de cada jugador. Lo decide INSTAGRAM_JUGADOR (constantes).
  instagram: opcional(60),
});

/**
 * Preinscripción con la planilla oficial (G10). Solo se usa con PREINSCRIPCION_V2.
 * TODO(back): S1 a S3 — persistir estos campos — ver "Recomendaciones de Backend" en el reporte
 * TODO(dato): D-9, confirmar los campos exactos con la planilla de la LEP
 */
export function esquemaPreinscripcionV2() {
  const { jugadores: _legado, ...base } = esquemaPreinscripcion().shape;
  void _legado;
  return z.object({
    ...base,
    facturacionNombre: texto("Falta el nombre de la persona de facturación", 2),
    facturacionApellido: texto("Falta el apellido de la persona de facturación", 2),
    facturacionTelefono: telefonoVE,
    capitanNombre: texto("Falta el nombre del capitán", 2),
    capitanTelefono: telefonoVE,
    delegadoNombre: texto("Falta el nombre del delegado", 2),
    delegadoTelefono: telefonoVE,
    instagramEmpresa: opcional(60),
    jugadores: z.array(esquemaJugadorV2),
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
  // Solo la pide quien busca equipo («Soy jugador»); los equipos no indican posición.
  posicion: z.enum(["DRIVE", "REVES", "INDISTINTO"], { error: "Elige la posición" }).optional(),
  edicionId: z.coerce.number({ error: "Elige la edición" }).int().positive({ error: "Elige la edición" }),
  nota: opcional(140),
  correo,
  telefono: telefonoVE,
  aceptaPublicar: casilla("Sin esta casilla no podemos publicarte"),
  sitio_web: honeypot,
}).refine((d) => d.tipo !== "BUSCO_EQUIPO" || d.posicion, {
  path: ["posicion"],
  error: "Elige la posición",
});

export const esquemaAviso = z.object({
  correo,
  empresa: opcional(),
  estado: texto("Falta el estado"),
  edicionId: z.coerce.number().int().positive().optional(),
  sitio_web: honeypot,
});
