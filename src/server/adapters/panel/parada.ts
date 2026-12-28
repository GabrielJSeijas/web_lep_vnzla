import "server-only";
import { cookies } from "next/headers";
import { COOKIE_PARADA_ACTIVA } from "@/lib/admin/rutas";
import { requirePanel } from "../../auth/guardas";
import { listarEdiciones } from "../../queries/admin/panel";

type Q = Record<string, string | string[] | undefined>;

/**
 * Parada activa de una pantalla del panel: `?edicion=` (si es válida), cookie
 * `lep_parada_activa`, la primera En juego o la primera de la lista. Es la misma
 * regla que usa el layout, así que la pantalla y el selector nunca discrepan.
 * Toda consulta de una vista de «parada activa» debe filtrar por este id.
 */
export async function resolverParadaActiva(q: Q = {}) {
  const [sesion, ediciones, jar] = await Promise.all([requirePanel(), listarEdiciones(), cookies()]);
  const uno = (v: string | string[] | undefined) => Number(Array.isArray(v) ? v[0] : v) || undefined;
  const candidata = uno(q.edicion) ?? (Number(jar.get(COOKIE_PARADA_ACTIVA)?.value) || undefined);
  const edicion =
    ediciones.find((e) => e.id === candidata) ?? ediciones.find((e) => e.situacion === "EN_JUEGO") ?? ediciones[0] ?? null;
  return { sesion, ediciones, edicion };
}
export type ParadaActiva = Awaited<ReturnType<typeof resolverParadaActiva>>;
