import "server-only";
import type { Rol } from "@prisma/client";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";

export const COOKIE_SESION = "lep_sesion";
export const DURACION_SESION_HORAS = 12;

export type PayloadSesion = { id: number; rol: Rol; tokenVersion: number };

function clave() {
  const secreto = process.env.AUTH_SECRET;
  if (!secreto || secreto.length < 32) {
    throw new Error(
      "Falta AUTH_SECRET (mínimo 32 caracteres) en .env. Genera uno con: openssl rand -base64 32",
    );
  }
  return new TextEncoder().encode(secreto);
}

export async function firmarSesion(payload: PayloadSesion) {
  return new SignJWT({ rol: payload.rol, tv: payload.tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.id))
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SESION_HORAS}h`)
    .sign(clave());
}

/** Verifica firma y vencimiento. NO consulta la base: eso lo hace requireRol. */
export async function leerToken(token: string | undefined): Promise<PayloadSesion | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || typeof payload.rol !== "string" || typeof payload.tv !== "number") {
      return null;
    }
    return { id, rol: payload.rol as Rol, tokenVersion: payload.tv };
  } catch {
    return null;
  }
}

export async function guardarCookie(token: string) {
  (await cookies()).set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACION_SESION_HORAS * 3600,
  });
}

export async function borrarCookie() {
  (await cookies()).delete(COOKIE_SESION);
}

export async function leerCookie() {
  return leerToken((await cookies()).get(COOKIE_SESION)?.value);
}
