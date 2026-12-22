"use server";

import "server-only";
import { TAGS } from "@/lib/tags";
import type { Resultado } from "@/lib/resultado";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { accion, invalidar } from "./base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

/**
 * Confirma los cruces de la vista previa. El servidor vuelve a validar todo:
 * ambos equipos aprobados de esa edición y categoría, y se salta los que ya
 * existen (repetir no duplica). Los partidos nacen sin fecha, hora ni cancha:
 * se programan después con la validación de cancha y hora habitual.
 * TODO(regla): todos contra todos a una vuelta es un supuesto.
 */
export async function confirmarCruces(_prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const edicionId = Number(fd.get("edicionId"));
    const categoriaId = Number(fd.get("categoriaId"));
    if (!edicionId || !categoriaId) return { ok: false, mensaje: "Elige la edición y la categoría." };

    const equipos = await db.equipo.findMany({
      where: { edicionId, categoriaId, situacion: "APROBADO" },
      select: { id: true },
    });
    const validos = new Set(equipos.map((e) => e.id));

    const elegidos = fd.getAll("cruce").map(String).flatMap((v) => {
      const [l, w] = v.split("-").map(Number);
      const jornada = Number(fd.get(`jornada_${v}`));
      return validos.has(l) && validos.has(w) && l !== w && Number.isInteger(jornada) && jornada >= 1 && jornada <= 60
        ? [{ localId: l, visitanteId: w, jornada }]
        : [];
    });
    if (elegidos.length === 0) return { ok: false, mensaje: "No hay cruces para crear." };

    const creados = await db.$transaction(async (tx) => {
      const existentes = await tx.partido.findMany({ where: { edicionId, categoriaId }, select: { localId: true, visitanteId: true } });
      const yaHay = new Set(
        existentes
          .filter((e): e is { localId: number; visitanteId: number } => e.localId !== null && e.visitanteId !== null)
          .map((e) => [e.localId, e.visitanteId].sort((a, b) => a - b).join("-")),
      );
      let n = 0;
      for (const c of elegidos) {
        const k = [c.localId, c.visitanteId].sort((a, b) => a - b).join("-");
        if (yaHay.has(k)) continue;
        yaHay.add(k);
        await tx.partido.create({ data: { edicionId, categoriaId, jornada: c.jornada, localId: c.localId, visitanteId: c.visitanteId } });
        n++;
      }
      await registrar(sesion, "partido.generarCruces", "Edicion", edicionId, { categoriaId, creados: n }, tx);
      return n;
    });
    invalidar(TAGS.partidos, TAGS.portada, TAGS.edicion(edicionId), TAGS.tabla(edicionId));
    return {
      ok: true,
      mensaje: creados ? `Se crearon ${creados} partidos. Ahora asigna fecha, hora y cancha.` : "Esos cruces ya existían. No se creó nada.",
    };
  });
}
