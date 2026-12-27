import * as z from "zod";
import { COMO_SUPO, MAX_JUGADORES, NIVELES_PATROCINIO, SECTORES } from "../constantes";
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

/** Jugador de la planilla oficial: nombre y apellido por separado, cédula, correo, nacimiento y celular. */
export const esquemaJugadorV2 = z.object({
  nombre: texto(FALTA_DATO, 2),
  apellido: texto(FALTA_DATO, 2),
  cedula: vacioAviso(cedulaVE),
  // Se completa solo con la categoría del formulario (una por formulario).
  categoria: lista(CODIGOS_CATEGORIA, "Elige la categoría"),
  fechaNacimiento,
  celular: telefonoPlanilla,
  correo: correoPlanilla,
  instagram: texto(FALTA_DATO, 2),
});

/**
 * Preinscripción oficial (planilla única). Todos los campos son obligatorios, salvo la lista de
 * jugadores, que puede ir vacía (el mínimo para aprobar se valida en el panel).
 * Capitán y delegado se piden con nombre, apellido, cargo, WhatsApp y correo; el servidor guarda
 * `contacto`/`cargo`/`capitan*`/`delegadoNombre`/`delegadoCorreo`/`delegadoTelefono`.
 * TODO(back): BLOQUEA EL MERGE A main. `delegadoCargo` se valida pero no tiene columna: hoy se pierde al guardar.
 */
export function esquemaPreinscripcionV2() {
  return z.object({
    empresa: texto(FALTA_DATO, 2),
    marca: opcional(),
    sector: lista(SECTORES, FALTA_DATO),
    edicionId: z.coerce.number({ error: FALTA_DATO }).int().positive({ error: FALTA_DATO }),
    categorias: z.array(z.enum(CODIGOS_CATEGORIA)).length(1, { error: FALTA_DATO }),
    // Capitán: nombre y apellido se validan aparte; `contacto` llega ya unido.
    contactoNombre: texto(FALTA_DATO, 2),
    contactoApellido: texto(FALTA_DATO, 2),
    contacto: texto(FALTA_DATO, 2),
    cargo: texto(FALTA_DATO, 2),
    whatsapp: telefonoPlanilla,
    correo: correoPlanilla,
    comoSupo: z.union([z.literal(""), z.enum(COMO_SUPO)]).optional(),
    aceptaContacto: casilla("Marca la casilla para poder contactarte"),
    sitio_web: honeypot,
    facturacionRazonSocial: texto(FALTA_DATO, 2),
    facturacionRif: rif,
    facturacionDireccion: texto(FALTA_DATO, 5),
    facturacionNombre: texto(FALTA_DATO, 2),
    facturacionApellido: texto(FALTA_DATO, 2),
    facturacionTelefono: telefonoPlanilla,
    // Delegado: nombre, apellido, cargo, WhatsApp y correo.
    delegadoNombrePila: texto(FALTA_DATO, 2),
    delegadoApellido: texto(FALTA_DATO, 2),
    delegadoCargo: texto(FALTA_DATO, 2),
    delegadoNombre: texto(FALTA_DATO, 2),
    delegadoCorreo: correoPlanilla,
    delegadoTelefono: telefonoPlanilla,
    delegadoEsCapitan: z.boolean().optional(),
    capitanNombre: texto(FALTA_DATO, 2),
    capitanCorreo: correoPlanilla,
    capitanTelefono: telefonoPlanilla,
    instagramEmpresa: texto(FALTA_DATO, 2),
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
