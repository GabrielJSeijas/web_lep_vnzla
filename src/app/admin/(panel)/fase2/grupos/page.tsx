import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, SkeletonCards, Titulo } from "@/components/admin/ui";
import {
  GruposLimpioCaracasView,
  type CategoriaGruposLimpio,
} from "@/components/fase2/torneo/GruposLimpioCaracasView";
import { GruposView } from "@/components/fase2/torneo/GruposView";
import { COOKIE_PARADA_ACTIVA, rutaArmarTorneo } from "@/lib/admin/rutas";
import type { TableroFase2 } from "@/lib/fase2/tipos";
import { soloLecturaParaMesa } from "@/lib/fase2/ui";
import { nombreEquipo } from "@/lib/formato";
import { requirePanel } from "@/server/auth/guardas";
import { db } from "@/server/db";
import { listarCategorias, listarEdiciones } from "@/server/queries/admin/panel";
import { getTableroFase2, modoFase2 } from "@/server/queries/fase2";
import { computeStandings } from "@/server/services/standings";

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

  // Flujo limpio exclusivo para paradas formato Caracas (separado de Armar torneo).
  if (edicion.formato === "CARACAS") {
    const edMeta = await db.edicion.findUnique({
      where: { id: edicion.id },
      select: { estadoJornadas: true },
    });

    if (edMeta?.estadoJornadas !== "PUBLICADAS") {
      return (
        <>
          <Titulo sub="Vista de los grupos armados y la tabla de posiciones por categoría.">
            Torneo · Grupos
          </Titulo>
          <EmptyState
            titulo="El torneo aún no está publicado"
            descripcion={
              sesion.rol === "ADMIN"
                ? "Arma los grupos pares, los enfrentamientos y los horarios desde Armar torneo y publícalo para verlo aquí."
                : "El administrador todavía está armando el torneo de esta parada."
            }
            accionPrincipal={
              sesion.rol === "ADMIN" ? (
                <Link
                  href={rutaArmarTorneo(edicion.id)}
                  className="inline-flex rounded-lg px-4 py-2 text-sm font-extrabold text-[var(--lep-navy)]"
                  style={{ background: "var(--lep-lime)" }}
                >
                  Ir a Armar torneo
                </Link>
              ) : undefined
            }
          />
        </>
      );
    }

    const [equiposDb, tablerosRawCaracas] = await Promise.all([
      db.equipo.findMany({
        where: { edicionId: edicion.id, situacion: { in: ["APROBADO", "RETIRADO"] } },
        select: {
          id: true,
          categoriaId: true,
          grupo: true,
          sufijo: true,
          logoUrl: true,
          situacion: true,
          empresa: { select: { nombre: true, marca: true, logoUrl: true } },
        },
        orderBy: [{ grupo: "asc" }, { empresa: { nombre: "asc" } }],
      }),
      Promise.all(categorias.map((cat) => getTableroFase2(edicion.id, cat.id))),
    ]);

    const tablerosCaracas = new Map(
      tablerosRawCaracas
        .filter((t): t is TableroFase2 => t !== null)
        .map((t) => [t.categoria.id, t]),
    );

    const categoriasLimpio: CategoriaGruposLimpio[] = [];
    for (const cat of categorias) {
      const eqsCat = equiposDb.filter((e) => e.categoriaId === cat.id);
      if (eqsCat.length === 0) continue;

      const tablero = tablerosCaracas.get(cat.id);
      const partidosGrp = (tablero?.partidos ?? []).filter(
        (p) => p.fase === "GRUPOS" && p.esVigente && p.estadoLlave === "OFICIAL",
      );

      const letras = [...new Set(eqsCat.map((e) => e.grupo || "A"))].sort();
      const grupos = letras.map((letra) => {
        const eqsGrupo = eqsCat.filter((e) => (e.grupo || "A") === letra);
        const logoPorId = new Map(
          eqsGrupo.map((e) => [e.id, e.logoUrl ?? e.empresa.logoUrl]),
        );
        const filasServidor = computeStandings(
          eqsGrupo.map((e) => ({
            id: e.id,
            nombre: nombreEquipo(e),
            retirado: e.situacion === "RETIRADO",
          })),
          partidosGrp
            .filter((p) => (p.grupo ?? "A") === letra && p.local && p.visitante)
            .map((p) => ({
              serieId: p.serieId ?? undefined,
              jornada: p.jornada,
              localId: p.local!.id,
              visitanteId: p.visitante!.id,
              situacion: p.situacion,
              ganadorId: p.ganadorId,
              sets: p.sets.map((s) => ({
                juegosLocal: s.local,
                juegosVisitante: s.visitante,
              })),
            })),
        );

        return {
          letra,
          filas: filasServidor.map((f, idx) => ({
            equipoId: f.equipoId,
            nombre: f.equipo,
            logoUrl: logoPorId.get(f.equipoId) ?? null,
            posicion: idx + 1,
            pj: f.jugados,
            pg: f.ganados,
            pp: f.perdidos,
            sf: f.setsFavor,
            sc: f.setsContra,
            gf: f.juegosFavor,
            gc: f.juegosContra,
            puntos: f.puntos,
            retirado: f.retirado,
          })),
        };
      });

      categoriasLimpio.push({
        id: cat.id,
        nombre: cat.nombre,
        codigo: cat.codigo,
        grupos,
      });
    }

    const catInicialId = uno(q.cat) ?? uno(q.categoria);

    return (
      <div className="-mx-4 -my-5 flex min-h-[calc(100dvh-58px)] flex-col sm:-mx-7 sm:-my-6">
        <GruposLimpioCaracasView
          edicionId={edicion.id}
          edicionNombre={edicion.ciudad}
          categorias={categoriasLimpio}
          categoriaInicialId={catInicialId}
        />
      </div>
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
