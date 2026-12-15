"use server";

import "server-only";
import * as z from "zod";
import type { Resultado } from "@/lib/resultado";
import { esquemaUsuario } from "@/lib/schemas";
import { hashearClave } from "../../auth/login";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { accion, formAObjeto, invalidar, MENSAJE_GUARDADO, validar } from "./base";

// Solo el ADMIN maneja usuarios y claves.
const SOLO_ADMIN = ["ADMIN"] as const;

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
  return accion(SOLO_ADMIN, async (sesion) => {
    const v = validar(esquemaClave, formAObjeto(fd));
    if (!v.ok) return v.resultado;
    const u = await db.usuario.findUnique({ where: { id: usuarioId }, select: { usuario: true } });
    if (!u) return { ok: false, mensaje: "No encontramos ese usuario." };
    await db.usuario.update({
      where: { id: usuarioId },
      data: { passwordHash: await hashearClave(v.datos.clave), tokenVersion: { increment: 1 } },
    });
    await db.intentoLogin.deleteMany({ where: { usuario: u.usuario } });
    await registrar(sesion, "usuario.clave", "Usuario", usuarioId);
    invalidar();
    return { ok: true, mensaje: `Clave de ${u.usuario} cambiada. Sus sesiones se cerraron.` };
  });
}

export async function alternarUsuarioActivo(usuarioId: number): Promise<Resultado> {
  return accion(SOLO_ADMIN, async (sesion) => {
    if (usuarioId === sesion.id) return { ok: false, mensaje: "No puedes desactivar tu propio usuario." };
    const u = await db.usuario.findUnique({ where: { id: usuarioId }, select: { activo: true } });
    if (!u) return { ok: false, mensaje: "No encontramos ese usuario." };
    await db.usuario.update({
      where: { id: usuarioId },
      data: { activo: !u.activo, tokenVersion: { increment: 1 } },
    });
    await registrar(sesion, "usuario.activo", "Usuario", usuarioId, { activo: !u.activo });
    invalidar();
    return { ok: true, mensaje: u.activo ? "Usuario desactivado." : "Usuario activado." };
  });
}
