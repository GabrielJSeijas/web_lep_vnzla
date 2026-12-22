import "server-only";
import type { AvisoCierre, BloqueoCierre, ResumenCierre } from "@/lib/fase3/contratos";
import { db } from "../../db";
import { obtenerGrillaPublicada } from "../jornadas";

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Lo que impide o advierte antes de cerrar una edición.
 * Bloquea: partidos vigentes sin resultado. Solo avisa: jornadas sin publicar y categorías sin podio completo.
 * TODO(back): validar también en el servidor al pasar a FINALIZADA (hoy lo exige solo la pantalla).
 */
export async function obtenerResumenCierre(edicionId: number): Promise<ResumenCierre | null> {
  const ed = await db.edicion.findUnique({ where: { id: edicionId }, select: { ciudad: true } });
  if (!ed) return null;
  const [pendientes, aprobados, grilla] = await Promise.all([
    db.partido.count({ where: { edicionId, esVigente: true, situacion: "PROGRAMADO" } }),
    db.equipo.findMany({ where: { edicionId, situacion: "APROBADO" }, select: { categoriaId: true, posicionFinal: true } }),
    obtenerGrillaPublicada(edicionId),
  ]);
  const bloqueos: BloqueoCierre[] = [];
  if (pendientes > 0) {
    bloqueos.push({ clave: "PARTIDOS_PENDIENTES", texto: `Faltan ${plural(pendientes, "partido por cargar", "partidos por cargar")}. Cárgalos o anúlalos antes de finalizar.` });
  }
  const avisos: AvisoCierre[] = [];
  if (!grilla) avisos.push({ clave: "SIN_GRILLA_PUBLICADA", texto: "Las jornadas no se publicaron." });
  const categorias = new Set(aprobados.map((e) => e.categoriaId));
  const sinCampeon = [...categorias].filter((c) => !aprobados.some((e) => e.categoriaId === c && e.posicionFinal === 1));
  if (sinCampeon.length > 0) {
    avisos.push({ clave: "PODIO_INCOMPLETO", texto: `${plural(sinCampeon.length, "categoría no tiene", "categorías no tienen")} campeón marcado. Se marca en Equipos.` });
  }
  return { edicionId, ciudad: ed.ciudad, bloqueos, avisos };
}
