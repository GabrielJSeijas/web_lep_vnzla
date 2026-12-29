import * as z from "zod";
import { COMO_SUPO, MAX_JUGADORES, NIVELES_PATROCINIO, SECTORES } from "../constantes";
import { VALORES_NIVEL_PADEL } from "../equipo/preinscripcion";
import {
  casilla, cedulaVE, CODIGOS_CATEGORIA, correo, honeypot, lista, opcional, telefonoVE, texto,
} from "./comunes";

/** Aviso único de la planilla: se muestra debajo de cada campo obligatorio que quedó vacío. */
export const FALTA_DATO = "Completa este dato para enviar la inscripción.";

/** Campos de la planilla: vacío → aviso único; con dato inválido → el aviso propio de cada campo. */
const vacioAviso = <O>(esquema: z.ZodType<O, string>) =>
  z.string({ error: FALTA_DATO }).min(1, { error: FALTA_DATO }).pipe(esquema);
const telefonoPlanilla = vacioAviso(telefonoVE);
const correoPlanilla = vacioAviso(correo);

/**
 * Dato que se puede dejar en blanco y completar después desde el panel del equipo: vacío → no
 * existe; con texto → se valida con las reglas propias de ese campo.
 */
const sinVacio = <O>(esquema: z.ZodType<O>) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), esquema.optional());

/** Fecha de nacimiento (AAAA-MM-DD): pasada y de alguien de 14 años o más. */
const fechaNacimiento = z
  .string({ error: FALTA_DATO })
  .min(1, { error: FALTA_DATO })
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Revisa la fecha de nacimiento" })
  .refine(
    (v) => {
      const t = Date.parse(v);
      if (Number.isNaN(t) || t >= Date.now()) return false;
      const anio = new Date(t).getUTCFullYear();
      return anio >= 1930 && anio <= new Date().getFullYear() - 14;
    },
    { error: "Revisa la fecha de nacimiento" },
  );

/** RIF venezolano: letra, ocho o nueve dígitos y, a veces, dígito verificador. */
const rif = z
  .string({ error: FALTA_DATO })
  .min(1, { error: FALTA_DATO })
  .transform((v) => v.replace(/[\s.-]/g, "").toUpperCase())
  .pipe(z.string().regex(/^[JGVEPC]\d{8,9}$/, { error: "Revisa el RIF, por ejemplo J-12345678-9" }));

/**
 * Jugador: «Nombre y apellidos» en una sola casilla es lo único que se pide para que cuente la fila.
 * Cédula, fecha de nacimiento, celular y categoría de federación se pueden completar después desde
 * el panel del equipo; si se escriben, se validan. La categoría LEP del jugador es privada del
 * panel y nunca viaja en este formulario. `apellido`, `correo` e `instagram` los lee el panel de
 * aprobación (`admin/preinscripciones.ts`), por eso siguen en el esquema.
 */
export const esquemaJugadorV2 = z.object({
  nombre: texto(FALTA_DATO, 2),
  apellido: opcional(),
  cedula: sinVacio(cedulaVE),
  categoria: sinVacio(lista(CODIGOS_CATEGORIA, "Elige la categoría")),
  categoriaFederacion: z.preprocess(
    (v) => (v === "" ? null : v),
    z.enum(VALORES_NIVEL_PADEL, { error: "Elige la categoría de federación" }).nullish(),
  ),
  fechaNacimiento: sinVacio(fechaNacimiento),
  celular: sinVacio(telefonoVE),
  correo: sinVacio(correo),
  instagram: opcional(60),
});

/**
 * Preinscripción: se puede enviar incompleta y completar después desde `/equipo`.
 * TODO(decisión: T1, Tony): lista final de obligatorios al enviar. Por ahora lo mínimo para crear la
 * cuenta y poder escribirles: empresa, nombre del equipo, edición, categoría y los datos del capitán
 * (nombre, correo, celular), más la casilla para contactarlos.
 * Todo lo demás (delegado, facturación, logo, Instagram, cargos y jugadores) es opcional y, si se
 * escribe, se valida. El capitán es el contacto principal (`contacto`, `whatsapp`, `correo`); si es
 * la misma persona que el delegado, el formulario copia los datos.
 * `sector` y `comoSupo` ya no se piden: el sector se guarda como «Otro».
 */
export function esquemaPreinscripcionV2() {
  return z.object({
    empresa: texto(FALTA_DATO, 2),
    marca: texto(FALTA_DATO, 2),
    sector: lista(SECTORES, FALTA_DATO).default("Otro"),
    edicionId: z.coerce.number({ error: FALTA_DATO }).int().positive({ error: FALTA_DATO }),
    categorias: z.array(z.enum(CODIGOS_CATEGORIA)).length(1, { error: FALTA_DATO }),
    contacto: texto(FALTA_DATO, 2),
    cargo: opcional(),
    whatsapp: telefonoPlanilla,
    correo: correoPlanilla,
    comoSupo: z.union([z.literal(""), z.enum(COMO_SUPO)]).optional(),
    aceptaContacto: casilla("Marca la casilla para poder contactarte"),
    sitio_web: honeypot,
    facturacionRazonSocial: sinVacio(texto(FALTA_DATO, 2)),
    facturacionRif: sinVacio(rif),
    facturacionDireccion: sinVacio(texto(FALTA_DATO, 5)),
    facturacionNombre: sinVacio(texto(FALTA_DATO, 2)),
    facturacionApellido: opcional(),
    facturacionTelefono: opcional(30),
    delegadoNombre: sinVacio(texto(FALTA_DATO, 2)),
    delegadoCorreo: sinVacio(correo),
    delegadoTelefono: sinVacio(telefonoVE),
    delegadoCargo: opcional(),
    delegadoEsCapitan: z.boolean().optional(),
    capitanNombre: texto(FALTA_DATO, 2),
    capitanCorreo: correoPlanilla,
    capitanTelefono: telefonoPlanilla,
    instagramEmpresa: opcional(60),
    jugadores: z.array(esquemaJugadorV2).max(MAX_JUGADORES, { error: `Máximo ${MAX_JUGADORES} jugadores por equipo` }),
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
