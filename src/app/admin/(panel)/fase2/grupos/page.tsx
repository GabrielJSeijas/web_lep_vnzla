import { cookies } from "next/headers";
import { Suspense } from "react";
import { EmptyState, SkeletonCards, Titulo } from "@/components/admin/ui";
import { GruposView } from "@/components/fase2/torneo/GruposView";
import { COOKIE_PARADA_ACTIVA } from "@/lib/admin/rutas";
import type { TableroFase2 } from "@/lib/fase2/tipos";
import { soloLecturaParaMesa } from "@/lib/fase2/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarCategorias, listarEdiciones } from "@/server/queries/admin/panel";
import { getTableroFase2, modoFase2 } from "@/server/queries/fase2";

export const metadata = { title: "Torneo · Grupos y cruces" };

type SearchParamsPromise = PageProps<"/admin/fase2/grupos">["searchParams"];

async function GruposContenido({ searchParams }: { searchParams: SearchParamsPromise }) {
  const sesion = await requirePanel();
  const modo = modoFase2();

  if (modo === "no-disponible") {
    return (
      <>
        <Titulo>Torneo · Grupos y cruces</Titulo>
        <EmptyState
          titulo="Módulo de Torneo no disponible"
          descripcion="Esta sección se activa cuando se integre el entorno de Fase 2."
        />
      </>
    );
  }

  const [q, ediciones, categorias, jar] = await Promise.all([
    searchParams,
    listarEdiciones(),
    listarCategorias(),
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

  if (!edicion || categorias.length === 0) {
    return (
      <>
        <Titulo>Torneo · Grupos y cruces</Titulo>
        <EmptyState
          titulo="Sin ediciones o categorías"
          descripcion="Crea primero una parada y habilita sus categorías para generar grupos."
        />
      </>
    );
  }

  // Cargar TODAS las categorías de la parada vía Promise.all (sin editar contexto.ts).
  const tablerosRaw = await Promise.all(
    categorias.map((cat) => getTableroFase2(edicion.id, cat.id)),
  );
  const tableros = tablerosRaw.filter((t): t is TableroFase2 => t !== null);

  const soloLectura = soloLecturaParaMesa(sesion.rol, edicion.situacion);
  const bloqueadoPreTorneo =
    sesion.rol === "MESA_TECNICA" &&
    (edicion.situacion === "PROXIMAMENTE" ||
      edicion.situacion === "INSCRIPCIONES_ABIERTAS");

  return (
    <div className="-mx-4 -my-5 flex min-h-[calc(100dvh-58px)] flex-col sm:-mx-7 sm:-my-6">
      <GruposView
        key={edicion.id}
        edicionId={edicion.id}
        edicionNombre={edicion.ciudad}
        situacionEdicion={edicion.situacion}
        usuario={sesion.usuario}
        rol={sesion.rol === "ADMIN" ? "ADMIN" : "MESA_TECNICA"}
        soloLectura={soloLectura}
        bloqueadoPreTorneo={bloqueadoPreTorneo}
        categorias={categorias}
        tableros={tableros}
      />
    </div>
  );
}

export default function GruposFase2({ searchParams }: PageProps<"/admin/fase2/grupos">) {
  return (
    <Suspense fallback={<SkeletonCards cantidad={3} />}>
      <GruposContenido searchParams={searchParams} />
    </Suspense>
  );
}
