import type { Rol } from "@prisma/client";

/**
 * Quién puede crear, restablecer la clave o revocar a quién.
 * ADMIN: a cualquiera. MESA_TECNICA: solo usuarios con rol EQUIPO,
 * nunca a un ADMIN ni a otra mesa técnica. Se evalúa en el servidor con el
 * rol del usuario OBJETIVO leído de la base.
 */
export function puedeGestionarUsuario(actor: Rol, objetivo: Rol): boolean {
  if (actor === "ADMIN") return true;
  if (actor === "MESA_TECNICA") return objetivo === "EQUIPO";
  return false;
}
