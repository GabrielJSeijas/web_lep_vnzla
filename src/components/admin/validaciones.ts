"use client";

import * as z from "zod";
import {
  esquemaCifra, esquemaEdicion, esquemaPartido, esquemaPatrocinante, esquemaSede, esquemaUsuario,
} from "@/lib/schemas";

/**
 * Esquemas con los que el panel valida en el navegador antes de enviar. Son los
 * mismos del servidor (src/lib/schemas/admin.ts). Las páginas piden uno por
 * nombre porque un esquema no se puede pasar de un componente de servidor a uno
 * de cliente.
 */
// Mismo mensaje que esquemaClave en src/server/actions/admin/usuarios.ts.
const esquemaClave = z.object({
  clave: z.string().min(10, { error: "La clave necesita al menos 10 caracteres" }),
});

export const VALIDACIONES = {
  clave: { esquema: esquemaClave },
  edicion: { esquema: esquemaEdicion, listas: ["categorias"] },
  sede: { esquema: esquemaSede },
  // La casilla «Es una final» llega como "on"; el servidor la convierte igual.
  partido: { esquema: esquemaPartido, extra: (fd: FormData) => ({ esFinal: fd.get("esFinal") === "on" }) },
  cifra: { esquema: esquemaCifra },
  patrocinante: { esquema: esquemaPatrocinante, listas: ["ediciones"] },
  usuario: { esquema: esquemaUsuario },
  // Crear el usuario de un equipo: el rol lo fija el servidor.
  usuarioEquipo: { esquema: esquemaUsuario, extra: () => ({ rol: "EQUIPO" }) },
} satisfies Record<
  string,
  { esquema: z.ZodType; listas?: string[]; extra?: (fd: FormData) => Record<string, unknown> }
>;

export type NombreValidacion = keyof typeof VALIDACIONES;
