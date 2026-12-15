import "server-only";
import bcrypt from "bcryptjs";
import { db } from "../db";

export const MAX_INTENTOS = 5;
export const VENTANA_MINUTOS = 15;

// Hash real de relleno para gastar el mismo tiempo cuando el usuario no existe.
let hashFalso: Promise<string> | undefined;
const relleno = () => (hashFalso ??= bcrypt.hash("relleno-sin-uso", 12));

export async function demasiadosIntentos(usuario: string) {
  const desde = new Date(Date.now() - VENTANA_MINUTOS * 60_000);
  const fallidos = await db.intentoLogin.count({
    where: { usuario, exitoso: false, creadoEn: { gte: desde } },
  });
  return fallidos >= MAX_INTENTOS;
}

/** Devuelve el usuario si la clave es correcta; si no, null. Registra el intento. */
export async function verificarCredenciales(usuario: string, clave: string) {
  const u = await db.usuario.findUnique({
    where: { usuario },
    select: { id: true, rol: true, passwordHash: true, activo: true, tokenVersion: true },
  });
  const coincide = await bcrypt.compare(clave, u?.passwordHash ?? (await relleno()));
  const ok = Boolean(u && u.activo && coincide);
  await db.intentoLogin.create({ data: { usuario, exitoso: ok } });
  if (ok) {
    // Un acceso correcto limpia los fallidos de la ventana.
    await db.intentoLogin.deleteMany({ where: { usuario, exitoso: false } });
  }
  return ok ? u : null;
}

export const hashearClave = (clave: string) => bcrypt.hash(clave, 12);
