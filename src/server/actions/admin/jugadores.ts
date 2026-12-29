"use server";

import "server-only";
import { z } from "zod";
import { VALORES_NIVEL_PADEL } from "@/lib/equipo/preinscripcion";
import type { Resultado } from "@/lib/resultado";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { accion, invalidar } from "./base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

const esquemaActualizarCategoriaLep = z.object({
  jugadorIds: z.array(z.number().int().positive()).min(1).max(50),
  categoriaLep: z.enum(VALORES_NIVEL_PADEL).nullable(),
});

/**
 * Actualiza exclusivamente `categoriaLep` (1.ª–7.ª o null) para ADMIN / MESA_TECNICA.
 * Nunca guarda el valor de `categoriaLep` ni `cedula` en el JSON de Auditoría.
 */
export async function actualizarCategoriaLepAction(entrada: {
  jugadorIds: number[];
  categoriaLep: string | null;
}): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const val = esquemaActualizarCategoriaLep.safeParse(entrada);
    if (!val.success) {
      return { ok: false, mensaje: "Categoría LEP inválida." };
    }

    if (sesion.rol === "MESA_TECNICA") {
      const bloqueado = await db.jugador.findFirst({
        where: {
          id: { in: val.data.jugadorIds },
          equipo: { edicion: { situacion: "FINALIZADA" } },
        },
        select: { id: true },
      });
      if (bloqueado) {
        return { ok: false, mensaje: "La parada está finalizada: es solo lectura para Mesa técnica." };
      }
    }

    const r = await db.jugador.updateMany({
      where: { id: { in: val.data.jugadorIds } },
      data: { categoriaLep: val.data.categoriaLep },
    });

    await registrar(sesion, "jugador.categoriaLep", "Jugador", val.data.jugadorIds[0] ?? null, {
      registrosActualizados: r.count,
      asignada: val.data.categoriaLep !== null,
    });
    invalidar(TAGS.ediciones);
    return {
      ok: true,
      mensaje:
        r.count > 1
          ? `Categoría LEP actualizada en ${r.count} registros del jugador.`
          : "Categoría LEP actualizada.",
    };
  });
}
