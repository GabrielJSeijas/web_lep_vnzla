import { soloLecturaParaMesa } from "@/lib/fase2/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarCategorias, listarEdiciones } from "@/server/queries/admin/panel";
import { getTableroFase2, modoFase2 } from "@/server/queries/fase2";

type Q = Record<string, string | string[] | undefined>;

/** Lo que comparten las tres pantallas de la Fase 2: sesión, edición, categoría y tablero. */
export async function contextoFase2(q: Q) {
  const sesion = await requirePanel();
  const modo = modoFase2();
  if (modo === "no-disponible") return { sesion, modo } as const;
  const [ediciones, categorias] = await Promise.all([listarEdiciones(), listarCategorias()]);
  const uno = (v: string | string[] | undefined) => Number(Array.isArray(v) ? v[0] : v) || undefined;
  const edicionId = uno(q.edicion) ?? ediciones.find((e) => e.situacion === "EN_JUEGO")?.id ?? ediciones[0]?.id;
  const categoriaId = categorias.some((c) => c.id === uno(q.categoria)) ? uno(q.categoria)! : categorias[0]?.id;
  if (!edicionId || !categoriaId) return { sesion, modo, vacio: true } as const;
  const tablero = await getTableroFase2(edicionId, categoriaId);
  if (!tablero) return { sesion, modo, vacio: true } as const;
  return {
    sesion, modo, edicionId, categoriaId, ediciones, categorias, tablero,
    soloLectura: soloLecturaParaMesa(sesion.rol, tablero.situacionEdicion),
    edicion: ediciones.find((e) => e.id === edicionId)!,
  } as const;
}
