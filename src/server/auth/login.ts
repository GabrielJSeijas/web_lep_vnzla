import "server-only";
import bcrypt from "bcryptjs";
import { db } from "../db";

export const MAX_POR_PAR = 5; // usuario + IP: 5 fallos cada 15 min
export const MAX_POR_USUARIO = 30; // un mismo usuario desde cualquier IP
export const MAX_POR_IP = 20; // una misma IP contra cualquier usuario
export const VENTANA_MINUTOS = 15;

// Hash real de relleno para gastar el mismo tiempo cuando el usuario no existe.
let hashFalso: Promise<string> | undefined;
const relleno = () => (hashFalso ??= bcrypt.hash("relleno-sin-uso", 12));

/**
 * Cada intento se guarda en IntentoLogin.usuario como «usuario|ip», sin
 * migración. Así quien escribe mal el usuario del administrador solo se
 * bloquea a sí mismo (par usuario+IP), no al administrador desde su IP.
 */
const clave = (usuario: string, ip: string) => `${usuario.replace(/\|/g, "")}|${ip}`;

/** Regla pura: ¿hay demasiados fallos recientes? */
export function superaLimites(c: { par: number; usuario: number; ip: number }) {
  return c.par >= MAX_POR_PAR || c.usuario >= MAX_POR_USUARIO || c.ip >= MAX_POR_IP;
}

export async function demasiadosIntentos(usuario: string, ip: string) {
  const desde = new Date(Date.now() - VENTANA_MINUTOS * 60_000);
  const base = { exitoso: false, creadoEn: { gte: desde } };
  const u = usuario.replace(/\|/g, "");
  const [par, deUsuario, deIp] = await Promise.all([
    db.intentoLogin.count({ where: { ...base, usuario: clave(usuario, ip) } }),
    db.intentoLogin.count({ where: { ...base, usuario: { startsWith: `${u}|` } } }),
    db.intentoLogin.count({ where: { ...base, usuario: { endsWith: `|${ip}` } } }),
  ]);
  return superaLimites({ par, usuario: deUsuario, ip: deIp });
}

/** Devuelve el usuario si la clave es correcta; si no, null. Registra el intento. */
export async function verificarCredenciales(usuario: string, claveIngresada: string, ip: string) {
  const u = await db.usuario.findUnique({
    where: { usuario },
    select: { id: true, rol: true, passwordHash: true, activo: true, tokenVersion: true },
  });
  const coincide = await bcrypt.compare(claveIngresada, u?.passwordHash ?? (await relleno()));
  const ok = Boolean(u && u.activo && coincide);
  await db.intentoLogin.create({ data: { usuario: clave(usuario, ip), exitoso: ok } });
  if (ok) {
    // Un acceso correcto limpia los fallos de ese par usuario+IP.
    await db.intentoLogin.deleteMany({ where: { usuario: clave(usuario, ip), exitoso: false } });
  }
  return ok ? u : null;
}

export const hashearClave = (claveNueva: string) => bcrypt.hash(claveNueva, 12);
