// Esquemas propios del panel Admin / Mesa técnica para editar equipos y jugadores (S1).
// Independientes de `src/lib/schemas/publicos.ts` para que cambios en el formulario
// público (G5) no rompan la edición administrativa.
import * as z from "zod";
import { VALORES_NIVEL_PADEL } from "../equipo/preinscripcion";
import { cedulaVE, correo, telefonoVE } from "./comunes";

const textoOpcional = (max = 120) =>
  z
    .string()
    .trim()
    .max(max, { error: "Es demasiado largo" })
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

export const esquemaJugadorAdmin = z.object({
  nombre: z.string().trim().min(2, { error: "Escribe el nombre del jugador" }).max(120),
  apellido: textoOpcional(120),
  cedula: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => {
      if (!v) return null;
      const r = cedulaVE.safeParse(v);
      return r.success ? r.data : "__INVALIDA__";
    })
    .refine((v) => v !== "__INVALIDA__", { error: "Revisa la cédula (ej. V-12345678)" }),
  fechaNacimiento: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), { error: "Usa el formato AAAA-MM-DD" }),
  celular: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => {
      if (!v) return null;
      const r = telefonoVE.safeParse(v);
      return r.success ? r.data : v;
    }),
  correo: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || correo.safeParse(v).success, { error: "Escribe un correo válido" }),
  instagram: textoOpcional(60),
  categoriaDeclaradaId: z.coerce
    .number()
    .int()
    .positive()
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  categoriaFederacion: z
    .enum(VALORES_NIVEL_PADEL)
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  /** PRIVADA: solo ADMIN / MESA_TECNICA. Nunca aceptar fuera del panel. */
  categoriaLep: z
    .enum(VALORES_NIVEL_PADEL)
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  estado: z.enum(["PENDIENTE", "APROBADO", "RECHAZADO"]).default("APROBADO"),
  notaRechazo: textoOpcional(240),
  /** Opcional al editar: permite mover el jugador a otro equipo de la misma parada. */
  equipoDestinoId: z.coerce
    .number()
    .int()
    .positive()
    .optional(),
});

export type EntradaJugadorAdmin = z.input<typeof esquemaJugadorAdmin>;
export type DatosJugadorAdmin = z.output<typeof esquemaJugadorAdmin>;
