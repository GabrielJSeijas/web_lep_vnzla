"use server";

import "server-only";
import { redirect } from "next/navigation";
import type { Resultado } from "@/lib/resultado";
import { firmarSesion, guardarCookie, borrarCookie } from "../../auth/sesion";
import { demasiadosIntentos, verificarCredenciales } from "../../auth/login";

export async function iniciarSesion(_prev: Resultado | null, fd: FormData): Promise<Resultado> {
  const usuario = String(fd.get("usuario") ?? "").trim().toLowerCase();
  const clave = String(fd.get("clave") ?? "");
  if (!usuario || !clave) return { ok: false, mensaje: "Escribe tu usuario y tu clave." };

  try {
    if (await demasiadosIntentos(usuario)) {
      return { ok: false, mensaje: "Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo." };
    }
    const u = await verificarCredenciales(usuario, clave);
    if (!u) return { ok: false, mensaje: "Usuario o clave incorrectos." };
    await guardarCookie(await firmarSesion({ id: u.id, rol: u.rol, tokenVersion: u.tokenVersion }));
  } catch (e) {
    console.error("[login]", e);
    return { ok: false, mensaje: "No pudimos iniciar sesión. Inténtalo de nuevo." };
  }
  redirect("/admin");
}

export async function cerrarSesion() {
  await borrarCookie();
  redirect("/admin/login");
}
