"use server";

import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Resultado } from "@/lib/resultado";
import { firmarSesion, guardarCookie, borrarCookie } from "../../auth/sesion";
import { DESTINO_POR_ROL } from "../../auth/destinos";
import { demasiadosIntentos, verificarCredenciales } from "../../auth/login";

async function ipDeLaPeticion() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "desconocida";
}

export async function iniciarSesion(_prev: Resultado | null, fd: FormData): Promise<Resultado> {
  const usuario = String(fd.get("usuario") ?? "").trim().toLowerCase();
  const clave = String(fd.get("clave") ?? "");
  if (!usuario || !clave) return { ok: false, mensaje: "Escribe tu usuario y tu clave." };

  let destino: string = "/";
  try {
    const ip = await ipDeLaPeticion();
    if (await demasiadosIntentos(usuario, ip)) {
      return { ok: false, mensaje: "Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo." };
    }
    const u = await verificarCredenciales(usuario, clave, ip);
    if (!u) return { ok: false, mensaje: "Usuario o clave incorrectos." };
    await guardarCookie(await firmarSesion({ id: u.id, rol: u.rol, tokenVersion: u.tokenVersion }));
    destino = DESTINO_POR_ROL[u.rol];
  } catch (e) {
    console.error("[login]", e);
    return { ok: false, mensaje: "No pudimos iniciar sesión. Inténtalo de nuevo." };
  }
  redirect(destino);
}

export async function cerrarSesion() {
  await borrarCookie();
  redirect("/admin/login");
}

export async function cerrarSesionEquipo() {
  await borrarCookie();
  redirect("/equipo/login");
}
