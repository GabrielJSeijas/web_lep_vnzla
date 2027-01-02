"use server";

import "server-only";
import type { Resultado } from "@/lib/resultado";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { accion, invalidar } from "./base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

/**
 * Gestiona solicitudes de refuerzos internamente en /admin/refuerzos (no se publican en la web).
 * Reutiliza la columna `aprobada`: `true` = atendida, `false` = pendiente.
 */
export async function moderarBolsa(
  id: number,
  decision: "atender" | "reabrir" | "eliminar" | "aprobar" | "rechazar" | "despublicar",
): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const pub = await db.publicacionBolsa.findUnique({ where: { id }, select: { id: true } });
    if (!pub) return { ok: false, mensaje: "No encontramos esa solicitud." };

    if (decision === "atender" || decision === "aprobar") {
      await db.publicacionBolsa.update({ where: { id }, data: { aprobada: true } });
      await registrar(sesion, "bolsa.atender", "PublicacionBolsa", id);
      invalidar(TAGS.bolsa);
      return { ok: true, mensaje: "Marcada como atendida." };
    }
    if (decision === "reabrir" || decision === "despublicar" || decision === "rechazar") {
      await db.publicacionBolsa.update({ where: { id }, data: { aprobada: false } });
      await registrar(sesion, "bolsa.reabrir", "PublicacionBolsa", id);
      invalidar(TAGS.bolsa);
      return { ok: true, mensaje: "Solicitud movida a Pendientes." };
    }
    if (decision === "eliminar") {
      await db.publicacionBolsa.delete({ where: { id } });
      await registrar(sesion, "bolsa.eliminar", "PublicacionBolsa", id);
      invalidar(TAGS.bolsa);
      return { ok: true, mensaje: "Solicitud eliminada." };
    }
    return { ok: false, mensaje: "Decisión no válida." };
  });
}
