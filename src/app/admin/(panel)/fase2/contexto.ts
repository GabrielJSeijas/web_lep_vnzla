import { cookies } from "next/headers";
import { COOKIE_PARADA_ACTIVA } from "@/lib/admin/rutas";
import { soloLecturaParaMesa } from "@/lib/fase2/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarCategorias, listarEdiciones } from "@/server/queries/admin/panel";
import { getTableroFase2, modoFase2 } from "@/server/queries/fase2";

type Q = Record<string, string | string[] | undefined>;

/** Lo que comparten las pantallas de la Fase 2: sesión, edición (URL o cookie), categoría y tablero. */
export async function contextoFase2(q: Q) {
  const sesion = await requirePanel();
  const modo = modoFase2();
  if (modo === "no-disponible") return { sesion, modo } as const;

  const [ediciones, categorias, jar] = await Promise.all([
    listarEdiciones(),
    listarCategorias(),
    cookies(),
  ]);

  const uno = (v: string | string[] | undefined) =>
    Number(Array.isArray(v) ? v[0] : v) || undefined;
  const cookieEdicion = Number(jar.get(COOKIE_PARADA_ACTIVA)?.value) || undefined;

  const edicionCandidata = uno(q.edicion) ?? cookieEdicion;
  const edicionId = ediciones.some((e) => e.id === edicionCandidata)
    ? edicionCandidata
    : (ediciones.find((e) => e.situacion === "EN_JUEGO")?.id ?? ediciones[0]?.id);

  const categoriaId = categorias.some((c) => c.id === uno(q.categoria))
    ? uno(q.categoria)!
    : categorias[0]?.id;

  if (!edicionId || !categoriaId) return { sesion, modo, vacio: true } as const;
  const tablero = await getTableroFase2(edicionId, categoriaId);
  if (!tablero) return { sesion, modo, vacio: true } as const;

  return {
    sesion,
    modo,
    edicionId,
    categoriaId,
    ediciones,
    categorias,
    tablero,
    soloLectura: soloLecturaParaMesa(sesion.rol, tablero.situacionEdicion),
    edicion: ediciones.find((e) => e.id === edicionId)!,
  } as const;
}