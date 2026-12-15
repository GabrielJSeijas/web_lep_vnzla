import "server-only";
import { ERROR_SERVIDOR, type Resultado } from "@/lib/resultado";

/** Un bot llena el campo trampa; se responde «éxito» sin guardar nada. */
export function esBot(datos: unknown) {
  return typeof datos === "object" && datos !== null && Boolean((datos as Record<string, unknown>).sitio_web);
}

export function origenDe(datos: unknown) {
  const o = (datos as Record<string, unknown> | null)?.origen;
  return typeof o === "string" && o ? o.slice(0, 200) : null;
}

/** Cualquier error inesperado llega al formulario con el mensaje de la guía. */
export async function conRespaldo(fn: () => Promise<Resultado>): Promise<Resultado> {
  try {
    return await fn();
  } catch (e) {
    console.error("[accion]", e);
    return { ok: false, mensaje: ERROR_SERVIDOR };
  }
}
