import { cookies } from "next/headers";
import { Suspense } from "react";
import { EmptyState, SkeletonTabla, Titulo } from "@/components/admin/ui";
import { ResultadosView } from "@/components/fase2/torneo/ResultadosView";
import { COOKIE_PARADA_ACTIVA } from "@/lib/admin/rutas";
import type { TableroFase2 } from "@/lib/fase2/tipos";
import { requirePanel } from "@/server/auth/guardas";
import {
  listarCategorias,
  listarEdiciones,
  listarEquipos,
} from "@/server/queries/admin/panel";
import { getTableroFase2, listarBloques, modoFase2 } from "@/server/queries/fase2";

export const metadata = { title: "Torneo · Tablas de posiciones" };

function strParam(v: string | string[] | undefined): string {
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

type SearchParamsPromise = PageProps<"/admin/resultados">["searchParams"];

async function ResultadosContenido({ searchParams }: { searchParams: SearchParamsPromise }) {
  await requirePanel();
  const modo = modoFase2();

  if (modo === "no-disponible") {
    return (
      <>
        <Titulo>Torneo · Tablas de posiciones</Titulo>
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
        <Titulo>Torneo · Tablas de posiciones</Titulo>
        <EmptyState
          titulo="Sin ediciones o categorías"
          descripcion="Crea primero una parada y habilita sus categorías."
        />
      </>
    );
  }

  const [tablerosRaw, bloques, equiposEdicion] = await Promise.all([
    Promise.all(categorias.map((cat) => getTableroFase2(edicion.id, cat.id))),
    listarBloques(edicion.id),
    listarEquipos(edicion.id).catch(() => []),
  ]);

  const tableros = tablerosRaw.filter((t): t is TableroFase2 => t !== null);
  const retiradosIds = equiposEdicion
    .filter((e) => e.situacion === "RETIRADO")
    .map((e) => e.id);

  const catInicial = strParam(q.cat) || strParam(q.categoria);
  const grpInicial = strParam(q.grp);
  const vistaParam = strParam(q.vista);
  const vistaInicial: "grupo" | "todos" =
    vistaParam === "todos" ? "todos" : "grupo";

  return (
    <div className="-mx-4 -my-5 flex min-h-[calc(100dvh-58px)] flex-col sm:-mx-7 sm:-my-6">
      <ResultadosView
        key={edicion.id}
        edicionId={edicion.id}
        edicionNombre={edicion.ciudad}
        categorias={categorias}
        tableros={tableros}
        bloquesIniciales={bloques}
        retiradosIds={retiradosIds}
        catInicial={catInicial}
        grpInicial={grpInicial}
        vistaInicial={vistaInicial}
      />
    </div>
  );
}

export default function ResultadosHoy({ searchParams }: PageProps<"/admin/resultados">) {
  return (
    <Suspense fallback={<SkeletonTabla filas={6} />}>
      <ResultadosContenido searchParams={searchParams} />
    </Suspense>
  );
}
