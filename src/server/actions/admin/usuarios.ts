"use server";

import "server-only";
import * as z from "zod";
import type { Resultado } from "@/lib/resultado";
import { esquemaUsuario } from "@/lib/schemas";
import { hashearClave } from "../../auth/login";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { puedeGestionarUsuario } from "../../services/permisos";
import { accion, formAObjeto, invalidar, MENSAJE_GUARDADO, validar } from "./base";

// Crear usuarios de cualquier rol: solo ADMIN. Restablecer clave y revocar:
// ADMIN a cualquiera; MESA_TECNICA únicamente a usuarios EQUIPO (se valida el
// rol del usuario objetivo en el servidor).
const SOLO_ADMIN = ["ADMIN"] as const;
const PANEL = ["ADMIN", "MESA_TECNICA"] as const;
const SIN_PERMISO_OBJETIVO = "No tienes permiso para gestionar a este usuario.";

export async function crearUsuario(_prev: Resultado | null, fd: FormData) {
  return accion(SOLO_ADMIN, async (sesion) => {
    const v = validar(esquemaUsuario, formAObjeto(fd));
    if (!v.ok) return v.resultado;
    if (await db.usuario.findUnique({ where: { usuario: v.datos.usuario }, select: { id: true } })) {
      return { ok: false, errores: { usuario: "Ese usuario ya existe" } };
    }
    const u = await db.usuario.create({
      data: {
        usuario: v.datos.usuario,
        passwordHash: await hashearClave(v.datos.clave),
        rol: v.datos.rol,
        correo: v.datos.correo || null,
      },
    });
    await registrar(sesion, "usuario.crear", "Usuario", u.id, { usuario: u.usuario, rol: u.rol });
    invalidar();
    return MENSAJE_GUARDADO;
  });
}

const esquemaClave = z.object({
  clave: z.string().min(10, { error: "La clave necesita al menos 10 caracteres" }),
});

/** Cambiar la clave cierra todas las sesiones de ese usuario (tokenVersion + 1). */
export async function cambiarClave(usuarioId: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaClave, formAObjeto(fd));
    if (!v.ok) return v.resultado;
    const u = await db.usuario.findUnique({ where: { id: usuarioId }, select: { usuario: true, rol: true } });
    if (!u) return { ok: false, mensaje: "No encontramos ese usuario." };
    if (!puedeGestionarUsuario(sesion.rol, u.rol)) return { ok: false, mensaje: SIN_PERMISO_OBJETIVO };
    await db.usuario.update({
      where: { id: usuarioId },
      data: { passwordHash: await hashearClave(v.datos.clave), tokenVersion: { increment: 1 } },
    });
    await db.intentoLogin.deleteMany({ where: { usuario: { startsWith: `${u.usuario}|` } } });
    await registrar(sesion, "usuario.clave", "Usuario", usuarioId);
    invalidar();
    return { ok: true, mensaje: `Clave de ${u.usuario} cambiada. Sus sesiones se cerraron.` };
  });
}

export async function alternarUsuarioActivo(usuarioId: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    if (usuarioId === sesion.id) return { ok: false, mensaje: "No puedes desactivar tu propio usuario." };
    const u = await db.usuario.findUnique({ where: { id: usuarioId }, select: { activo: true, rol: true } });
    if (!u) return { ok: false, mensaje: "No encontramos ese usuario." };
    if (!puedeGestionarUsuario(sesion.rol, u.rol)) return { ok: false, mensaje: SIN_PERMISO_OBJETIVO };
    await db.usuario.update({
      where: { id: usuarioId },
      data: { activo: !u.activo, tokenVersion: { increment: 1 } },
    });
    await registrar(sesion, "usuario.activo", "Usuario", usuarioId, { activo: !u.activo });
    invalidar();
    return { ok: true, mensaje: u.activo ? "Usuario desactivado." : "Usuario activado." };
  });
}
