// Validación pura para editar una serie ya publicada sin perder sets ni alineación (S4).
import * as z from "zod";
import { esHoraBloqueValida } from "./formato-torneo";

export const esquemaEditarSeriePublicada = z
  .object({
    partidoBaseId: z.coerce.number().int().positive(),
    jornada: z.coerce.number().int().min(1, { error: "La jornada debe ser al menos 1" }).max(50),
    hora: z
      .string()
      .trim()
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null))
      .refine((v) => v === null || esHoraBloqueValida(v), {
        error: "Hora inválida. Usa formato HH:mm (ej. 10:30, 14:00).",
      }),
    cancha: z
      .string()
      .trim()
      .max(20, { error: "Cancha demasiado larga" })
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    localId: z.coerce.number().int().positive().nullable().optional().transform((v) => v ?? null),
    visitanteId: z.coerce.number().int().positive().nullable().optional().transform((v) => v ?? null),
    motivo: z.string().trim().min(3, { error: "Indica el motivo del cambio (mínimo 3 caracteres)" }).max(240),
  })
  .refine(
    (d) => d.localId === null || d.visitanteId === null || d.localId !== d.visitanteId,
    { message: "El equipo local y visitante no pueden ser el mismo.", path: ["visitanteId"] },
  );

export type EntradaEditarSeriePublicada = z.input<typeof esquemaEditarSeriePublicada>;
export type DatosEditarSeriePublicada = z.output<typeof esquemaEditarSeriePublicada>;
