import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "../db";
import type { Sesion } from "../auth/guardas";

type Cliente = Prisma.TransactionClient | typeof db;

/** Cada escritura del panel deja quién, qué y cuándo. Acepta una transacción. */
export async function registrar(
  sesion: Sesion,
  accion: string,
  entidad: string,
  entidadId: number | null,
  detalle?: Prisma.InputJsonValue,
  cliente: Cliente = db,
) {
  await cliente.auditoria.create({
    data: { usuarioId: sesion.id, usuario: sesion.usuario, accion, entidad, entidadId, detalle },
  });
}
