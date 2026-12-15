"use server";

import "server-only";
import type { Resultado } from "@/lib/resultado";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { accion, invalidar } from "./base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

/**
 * Aprobar la publica; rechazar y despublicar la retiran (caducan al instante,
 * el registro queda). Solo las aprobadas y vigentes salen en la bolsa pública.
 */
export async function moderarBolsa(id: number, decision: "aprobar" | "rechazar" | "despublicar"): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const pub = await db.publicacionBolsa.findUnique({ where: { id }, select: { id: true } });
    if (!pub) return { ok: false, mensaje: "No encontramos esa publicación." };
    if (decision === "aprobar") {
      await db.publicacionBolsa.update({ where: { id }, data: { aprobada: true } });
    } else if (decision === "rechazar" || decision === "despublicar") {
      await db.publicacionBolsa.update({ where: { id }, data: { aprobada: false, caducaEn: new Date() } });
    } else {
      return { ok: false, mensaje: "Decisión no válida." };
    }
    await registrar(sesion, `bolsa.${decision}`, "PublicacionBolsa", id);
    invalidar(TAGS.bolsa);
    return { ok: true, mensaje: decision === "aprobar" ? "Publicación aprobada." : "Publicación retirada." };
  });
}
