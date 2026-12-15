import "server-only";
import type { Rol } from "@prisma/client";
import { revalidatePath, updateTag } from "next/cache";
import { ERROR_SERVIDOR, type Resultado } from "@/lib/resultado";
import { erroresPorCampo } from "@/lib/schemas";
import type * as z from "zod";
import { AccesoDenegado, requireRol, type Sesion } from "../../auth/guardas";

/**
 * Envoltura de toda Server Action del panel: comprueba rol y sesión contra la
 * base ANTES de ejecutar nada y convierte cualquier fallo en un Resultado.
 */
export async function accion(
  roles: readonly Rol[],
  fn: (sesion: Sesion) => Promise<Resultado>,
): Promise<Resultado> {
  try {
    return await fn(await requireRol(roles));
  } catch (e) {
    if (e instanceof AccesoDenegado) return { ok: false, mensaje: e.message };
    console.error("[admin]", e);
    return { ok: false, mensaje: ERROR_SERVIDOR };
  }
}

/** Invalida las lecturas públicas afectadas y refresca las pantallas del panel. */
export function invalidar(...tags: string[]) {
  for (const t of new Set(tags)) updateTag(t);
  revalidatePath("/admin", "layout");
}

export function validar<S extends z.ZodType>(esquema: S, datos: unknown) {
  const r = esquema.safeParse(datos);
  return r.success
    ? ({ ok: true, datos: r.data } as const)
    : ({ ok: false, resultado: { ok: false, errores: erroresPorCampo(r.error) } satisfies Resultado } as const);
}

/** FormData → objeto; los campos repetidos (casillas) llegan como lista. */
export function formAObjeto(fd: FormData, listas: string[] = []) {
  const o: Record<string, unknown> = {};
  for (const k of new Set(fd.keys())) o[k] = listas.includes(k) ? fd.getAll(k) : fd.get(k);
  for (const k of listas) o[k] ??= [];
  return o;
}

export const MENSAJE_GUARDADO: Resultado = { ok: true, mensaje: "Guardado." };
