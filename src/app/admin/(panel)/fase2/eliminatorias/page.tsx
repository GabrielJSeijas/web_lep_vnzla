import { cookies } from "next/headers";
import { Suspense } from "react";
import { EmptyState, SkeletonCards, Titulo } from "@/components/admin/ui";
import { LlavesEliminatoriasView } from "@/components/torneo/LlavesEliminatoriasView";
import { COOKIE_PARADA_ACTIVA, rutaGrilla } from "@/lib/admin/rutas";
import { soloLecturaParaMesa } from "@/lib/fase2/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarEdiciones } from "@/server/queries/admin/panel";
import { getLlavesEliminatorias } from "@/server/queries/eliminatorias";

export const metadata = { title: "Eliminatorias" };

type SearchParamsPromise = PageProps<"/admin/fase2/eliminatorias">["searchParams"];

async function EliminatoriasContenido({
  searchParams,
}: {
  searchParams: SearchParamsPromise;
}) {
  const sesion = await requirePanel();
  const [q, ediciones, jar] = await Promise.all([
    searchParams,
    listarEdiciones(),
    cookies(),
  ]);

  const uno = (v: string | string[] | undefined) =>
    Number(Array.isArray(v) ? v[0] : v) || undefined;
  const cookieEdicion = Number(jar.get(COOKIE_PARADA_ACTIVA)?.value) || undefined;
  const edicionCandidata = uno(q.edicion) ?? cookieEdicion;
  const edicion =
    ediciones.find((e) => e.id === edicionCandidata) ??
    ediciones.find((e) => e.situacion === "EN_JUEGO") ??
    ediciones[0];

  if (!edicion) {
    return (
      <>
        <Titulo>Eliminatorias</Titulo>
        <EmptyState
          titulo="Sin paradas disponibles"
          descripcion="Crea una parada para consultar sus llaves eliminatorias."
        />
      </>
    );
  }

  const categorias = await getLlavesEliminatorias(edicion.id);
  const catInicial = uno(q.cat) ?? uno(q.categoria);

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-5">
      <Titulo sub="Semifinales, 3.º puesto y final por categoría. Se actualizan automáticamente con cada resultado.">
        Eliminatorias · {edicion.ciudad}
      </Titulo>

      <LlavesEliminatoriasView
        categorias={categorias}
        categoriaInicialId={catInicial}
        edicionNombre={edicion.ciudad}
        soloLectura={soloLecturaParaMesa(sesion.rol, edicion.situacion)}
        hrefHorariosBase={rutaGrilla()}
      />
    </div>
  );
}

export default function EliminatoriasPage({
  searchParams,
}: {
  searchParams: SearchParamsPromise;
}) {
  return (
    <Suspense fallback={<SkeletonCards />}>
      <EliminatoriasContenido searchParams={searchParams} />
    </Suspense>
  );
}
