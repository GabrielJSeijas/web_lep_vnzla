import "server-only";
import type { Rol } from "@prisma/client";
import { redirect } from "next/navigation";
import { db } from "../db";
import { leerCookie } from "./sesion";

export type Sesion = { id: number; usuario: string; rol: Rol };

export class AccesoDenegado extends Error {
  constructor(motivo: "SIN_SESION" | "SIN_PERMISO") {
    super(motivo === "SIN_SESION" ? "Inicia sesión para continuar" : "No tienes permiso para esto");
    this.name = "AccesoDenegado";
  }
}

/**
 * Devuelve la sesión solo si el token es válido Y el usuario sigue activo con
 * la misma tokenVersion en la base (cambiar la clave o desactivar al usuario
 * cierra sus sesiones). Se llama en cada Server Action y cada página protegida.
 */
export async function requireRol(roles: readonly Rol[]): Promise<Sesion> {
  const token = await leerCookie();
  if (!token) throw new AccesoDenegado("SIN_SESION");

  const u = await db.usuario.findUnique({
    where: { id: token.id },
    select: { id: true, usuario: true, rol: true, activo: true, tokenVersion: true },
  });
  if (!u || !u.activo || u.tokenVersion !== token.tokenVersion) throw new AccesoDenegado("SIN_SESION");
  if (!roles.includes(u.rol)) throw new AccesoDenegado("SIN_PERMISO");
  return { id: u.id, usuario: u.usuario, rol: u.rol };
}

export const ROLES_PANEL = ["ADMIN", "MESA_TECNICA"] as const satisfies readonly Rol[];

/** Para páginas del panel: sin sesión o sin permiso, a la pantalla de acceso. */
export async function requirePanel(roles: readonly Rol[] = ROLES_PANEL) {
  try {
    return await requireRol(roles);
  } catch (e) {
    if (e instanceof AccesoDenegado) {
      redirect(e.message.startsWith("Inicia") ? "/admin/login" : "/admin/login?permiso=1");
    }
    throw e;
  }
}

/**
 * Área de equipos: solo rol EQUIPO. El equipo sale SIEMPRE de la sesión
 * (Equipo.usuarioId), nunca de un parámetro de la URL.
 * Sin sesión → /equipo/login. Mesa técnica o ADMIN → /admin.
 */
export async function requireEquipo() {
  let sesion: Sesion;
  try {
    sesion = await requireRol(["EQUIPO"]);
  } catch (e) {
    if (e instanceof AccesoDenegado) {
      redirect(e.message.startsWith("Inicia") ? "/equipo/login" : "/admin");
    }
    throw e;
  }
  return sesion;
}
