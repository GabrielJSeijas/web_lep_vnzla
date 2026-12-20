import { cookies } from "next/headers";
import { Suspense } from "react";
import { EmptyState, SkeletonTabla, Titulo } from "@/components/admin/ui";
import { ResultadosView, type TablaGrupoOficial } from "@/components/fase2/torneo/ResultadosView";
import { COOKIE_PARADA_ACTIVA } from "@/lib/admin/rutas";
import type { TableroFase2 } from "@/lib/fase2/tipos";
import { requirePanel } from "@/server/auth/guardas";
import {
  listarCategorias,
  listarEdiciones,
  listarEquipos,
} from "@/server/queries/admin/panel";
import { getTableroFase2, listarBloques, modoFase2 } from "@/server/queries/fase2";
import { computeStandings } from "@/server/services/standings";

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
  const retiradosSet = new Set(retiradosIds);

  // Calcula tablas oficiales en servidor con src/server/services/standings.ts (única fuente de verdad).
  const tablasOficialesPorCat: Record<number, TablaGrupoOficial[]> = {};
  for (const t of tableros) {
    const oficiales = t.partidos.filter(
      (p) => p.fase === "GRUPOS" && p.esVigente && p.estadoLlave === "OFICIAL",
    );
    if (oficiales.length === 0) continue;

    const letras = [...new Set(oficiales.map((p) => p.grupo ?? "A"))].sort();
    const nombrePorId = new Map(t.equipos.map((e) => [e.id, e.nombre]));

    tablasOficialesPorCat[t.categoria.id] = letras.map((letra) => {
      const partidosGrp = oficiales.filter((p) => (p.grupo ?? "A") === letra);
      const idsGrupo = new Set<number>();
      for (const p of partidosGrp) {
        if (p.local) idsGrupo.add(p.local.id);
        if (p.visitante) idsGrupo.add(p.visitante.id);
      }
      const equiposTabla = (idsGrupo.size > 0
        ? [...idsGrupo].map((id) => ({
            id,
            nombre: nombrePorId.get(id) ?? `Equipo ${id}`,
            retirado: retiradosSet.has(id),
          }))
        : t.equipos
            .filter((e) => (e.grupo ?? "A") === letra)
            .map((e) => ({ id: e.id, nombre: e.nombre, retirado: retiradosSet.has(e.id) })));

      const filasServidor = computeStandings(
        equiposTabla,
        partidosGrp
          .filter((p) => p.local && p.visitante)
          .map((p) => ({
            serieId: p.serieId ?? undefined,
            jornada: p.jornada,
            localId: p.local!.id,
            visitanteId: p.visitante!.id,
            situacion: p.situacion,
            ganadorId: p.ganadorId,
            sets: p.sets.map((s) => ({ juegosLocal: s.local, juegosVisitante: s.visitante })),
          })),
      );

      return {
        letra,
        titulo: `Grupo ${letra} · ${t.categoria.nombre}`,
        sinPartidos: filasServidor.every((f) => f.jugados === 0),
        filas: filasServidor.map((f, idx) => ({
          equipoId: f.equipoId,
          equipo: f.equipo,
          grupo: letra,
          retirado: f.retirado,
          pj: f.jugados,
          pg: f.ganados,
          pp: f.perdidos,
          difPartidos: f.ganados - f.perdidos,
          sg: f.seriesGanadas,
          sf: f.setsFavor,
          sc: f.setsContra,
          difSets: f.setsFavor - f.setsContra,
          gf: f.juegosFavor,
          gc: f.juegosContra,
          difJuegos: f.juegosFavor - f.juegosContra,
          puntos: f.puntos,
          posicion: idx + 1,
          desempateAplicado: f.desempateAplicado ?? null,
        })),
      };
    });
  }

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
        tablasOficialesPorCat={tablasOficialesPorCat}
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
