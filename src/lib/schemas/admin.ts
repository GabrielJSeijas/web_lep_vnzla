// Formularios del panel de mesa técnica (llegan como FormData).
import * as z from "zod";
import { CODIGOS_CATEGORIA, opcional, texto } from "./comunes";

const entero = (error: string, min = 0) =>
  z.coerce.number({ error }).int({ error }).min(min, { error });

/** "2027-02-23" → fecha UTC a medianoche (las columnas son @db.Date). */
const fecha = (error: string) =>
  z
    .string({ error })
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error })
    .transform((v) => new Date(`${v}T00:00:00.000Z`));

const fechaOpcional = z
  .string()
  .optional()
  .transform((v) => (v ? new Date(`${v}T00:00:00.000Z`) : null))
  .refine((d) => d === null || !Number.isNaN(d.getTime()), { error: "Fecha inválida" });

export const esquemaEdicion = z
  .object({
    estadoId: entero("Elige el estado", 1),
    sedeId: z.string().optional().transform((v) => (v ? Number(v) : null)),
    ciudad: texto("Falta la ciudad", 2),
    numero: entero("Falta el número de edición", 1),
    fechaInicio: fecha("Falta la fecha de inicio"),
    fechaFin: fecha("Falta la fecha de fin"),
    cierreInscripciones: fechaOpcional,
    formato: z.enum(["INTERIOR", "CARACAS"], { error: "Elige el formato" }),
    precioJugador: z.coerce.number({ error: "Falta el precio" }).min(0),
    minimoEquipo: z.coerce.number({ error: "Falta el mínimo por equipo" }).min(0),
    minimoJugadores: entero("Falta el mínimo de jugadores", 1),
    partidosGarantizados: entero("Faltan los partidos garantizados", 0),
    partidosFinal: entero("Faltan los partidos de final", 0),
    cupoEquipos: z.string().optional().transform((v) => (v ? Number(v) : null)),
    categorias: z.array(z.enum(CODIGOS_CATEGORIA)).min(1, { error: "Elige al menos una categoría" }),
  })
  .refine((e) => e.fechaFin >= e.fechaInicio, {
    error: "La fecha de fin no puede ser antes del inicio",
    path: ["fechaFin"],
  });

export const esquemaSede = z.object({
  estadoId: entero("Elige el estado", 1),
  nombre: texto("Falta el nombre del club", 2),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, { error: "Solo minúsculas, números y guiones" }),
  ciudad: texto("Falta la ciudad", 2),
  direccion: opcional(250),
  lat: z.string().optional().transform((v) => (v ? Number(v) : null)),
  lng: z.string().optional().transform((v) => (v ? Number(v) : null)),
  canchas: z.string().optional().transform((v) => (v ? Number(v) : null)),
  contacto: opcional(),
  estacionamiento: opcional(250),
  // Solo https: el valor termina en un enlace público.
  url: z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Escribe la dirección completa, con https://" }).max(250)]).optional(),
});

export const esquemaPartido = z
  .object({
    edicionId: entero("Elige la edición", 1),
    categoriaId: entero("Elige la categoría", 1),
    jornada: entero("Falta la jornada", 1),
    localId: entero("Elige el equipo local", 1),
    visitanteId: entero("Elige el equipo visitante", 1),
    fecha: fecha("Falta la fecha"),
    hora: z.string().regex(/^\d{2}:\d{2}$/, { error: "Escribe la hora como 17:30" }),
    cancha: texto("Falta la cancha"),
    esFinal: z.boolean(),
  })
  .refine((p) => p.localId !== p.visitanteId, {
    error: "Los dos equipos tienen que ser distintos",
    path: ["visitanteId"],
  });

export const esquemaPatrocinante = z.object({
  empresaId: entero("Elige la empresa", 1),
  nivel: z.enum(["CIRCUITO", "REGIONAL", "ALIADO"], { error: "Elige el nivel" }),
  logoUrl: opcional(300),
  orden: entero("Falta el orden", 0),
  ediciones: z.array(z.coerce.number().int().positive()),
});

export const esquemaCifra = z.object({
  valor: texto("Falta el valor", 1),
  etiqueta: texto("Falta la etiqueta", 2),
  orden: entero("Falta el orden", 0),
});

export const esquemaUsuario = z.object({
  usuario: z
    .string()
    .trim()
    .min(3, { error: "Mínimo 3 caracteres" })
    .regex(/^[a-z0-9._-]+$/, { error: "Solo minúsculas, números, punto, guion y guion bajo" }),
  clave: z.string().min(10, { error: "La clave necesita al menos 10 caracteres" }),
  rol: z.enum(["ADMIN", "MESA_TECNICA", "EQUIPO", "PATROCINANTE"], { error: "Elige el rol" }),
  correo: opcional(),
});

export const esquemaMinJugadores = z.object({
  minJugadoresParaAprobar: entero("El mínimo debe ser un número entero desde 0", 0),
});
