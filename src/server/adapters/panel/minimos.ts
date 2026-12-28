import "server-only";
import { MINIMOS_APROBACION, type MinimosAprobacion } from "@/lib/admin/minimos";

/** TODO(back): leerlos de la configuración del servidor. Mientras tanto son constantes: Caracas 10, Regiones 4. */
export async function obtenerMinimosAprobacion(): Promise<MinimosAprobacion> {
  return MINIMOS_APROBACION;
}
