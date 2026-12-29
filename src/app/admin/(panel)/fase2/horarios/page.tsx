import { cookies } from "next/headers";
import { Suspense } from "react";
import { EmptyState, SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { GrillaView } from "@/components/fase2/torneo/GrillaView";
import type { JugadorNomina } from "@/components/fase2/torneo/tipos";
import { COOKIE_PARADA_ACTIVA } from "@/lib/admin/rutas";
import type { TableroFase2 } from "@/lib/fase2/tipos";
import { soloLecturaParaMesa } from "@/lib/fase2/ui";
import Link from "next/link";
import {
  HorariosGrillaCaracasView,
  type PartidoHorarioCaracas,
} from "@/components/fase2/torneo/HorariosGrillaCaracasView";
import type { JugadorOpcion } from "@/components/fase2/torneo/ManejarSerieModal";
import { ETIQUETA_TIEBREAK_DESEMPATE } from "@/lib/jornadas/formato-torneo";
import { rutaArmarTorneo } from "@/lib/admin/rutas";
import { nombreEquipo } from "@/lib/formato";
import { obtenerGrillaPublicada } from "@/server/adapters/jornadas";
import { requirePanel } from "@/server/auth/guardas";
import { db } from "@/server/db";
import {
  listarCategorias,
  listarEdiciones,
  listarSedes,
} from "@/server/queries/admin/panel";
import { getTableroFase2, listarBloques, modoFase2 } from "@/server/queries/fase2";

export const metadata = { title: "Horarios y Resultados" };

function strParam(v: string | string[] | undefined): string {
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

type SearchParamsPromise = PageProps<"/admin/fase2/horarios">["searchParams"];

async function HorariosContenido({ searchParams }: { searchParams: SearchParamsPromise }) {
  const sesion = await requirePanel();
  const modo = modoFase2();

  if (modo === "no-disponible") {
    return (
      <>
        <Titulo>Torneo · Grilla y resultados</Titulo>
        <EmptyState
          titulo="Módulo de Torneo no disponible"
          descripcion="Esta sección se activa cuando se integre el entorno de Fase 2."
        />
      </>
    );
  }

  const [q, ediciones, categorias, sedes, jar] = await Promise.all([
    searchParams,
    listarEdiciones(),
    listarCategorias(),
    listarSedes(),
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
        <Titulo>Torneo · Grilla y resultados</Titulo>
        <EmptyState
          titulo="Sin ediciones o categorías"
          descripcion="Crea primero una parada y habilita sus categorías."
        />
      </>
    );
  }

  const [tablerosRaw, bloques, jugadoresDb] = await Promise.all([
    Promise.all(categorias.map((cat) => getTableroFase2(edicion.id, cat.id))),
    listarBloques(edicion.id),
    db.jugador
      .findMany({
        where: { equipo: { edicionId: edicion.id } },
        select: {
          id: true,
          equipoId: true,
          nombre: true,
          cedula: true,
          categoriaDeclaradaId: true,
          estado: true,
          notaRechazo: true,
          categoriaDeclarada: { select: { nombre: true } },
        },
        orderBy: { nombre: "asc" },
      })
      .catch(() => []),
  ]);

  const tableros = tablerosRaw.filter((t): t is TableroFase2 => t !== null);
  const sede = sedes.find((s) => s.id === edicion.sedeId) ?? sedes[0] ?? null;

  const nominaBD: JugadorNomina[] = jugadoresDb.map((j) => ({
    id: j.id,
    equipoId: j.equipoId,
    nombre: j.nombre,
    cedula: j.cedula,
    categoriaDeclaradaId: j.categoriaDeclaradaId,
    categoriaDeclaradaNombre: j.categoriaDeclarada?.nombre ?? null,
    estado: j.estado,
    notaRechazo: j.notaRechazo,
  }));

  const filtrosIniciales = {
    fecha: strParam(q.fecha),
    cat: strParam(q.cat) || strParam(q.categoria),
    grp: strParam(q.grp),
    estado: strParam(q.estado),
    serieId: strParam(q.serieId),
    partidoId: strParam(q.partidoId),
    sinUbicar: strParam(q.sinUbicar) === "1",
    conflictos: strParam(q.conflictos) === "1",
    equipoId: strParam(q.equipoId),
  };

  const grillaPublicada = await obtenerGrillaPublicada(edicion.id);

  // Flujo automático simplificado unificado para Caracas y Regiones (INTERIOR).
  if (edicion.formato === "CARACAS" || edicion.formato === "INTERIOR") {
    if (!grillaPublicada) {
      return (
        <>
          <Titulo sub="Asignación de canchas y manejo de series por jornada.">
            Horarios y Resultados
          </Titulo>
          <EmptyState
            titulo="El torneo aún no está publicado"
            descripcion={
              sesion.rol === "ADMIN"
                ? "Publica primero los grupos, enfrentamientos y horarios desde Armar torneo."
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

    const [rows, jugadoresAprobados, edicionMeta, equiposEd] = await Promise.all([
      db.partido.findMany({
        where: { edicionId: edicion.id, esVigente: true, estadoLlave: "OFICIAL" },
        orderBy: [
          { jornada: "asc" },
          { hora: "asc" },
          { ordenEnSerie: "asc" },
          { id: "asc" },
        ],
        select: {
          id: true,
          categoriaId: true,
          grupo: true,
          serieId: true,
          ordenEnSerie: true,
          jornada: true,
          hora: true,
          cancha: true,
          fase: true,
          etiqueta: true,
          situacion: true,
          localId: true,
          visitanteId: true,
          ganadorId: true,
          reglaLocal: true,
          reglaVisitante: true,
          categoria: { select: { nombre: true } },
          local: {
            select: {
              sufijo: true,
              logoUrl: true,
              empresa: { select: { nombre: true, marca: true, logoUrl: true } },
            },
          },
          visitante: {
            select: {
              sufijo: true,
              logoUrl: true,
              empresa: { select: { nombre: true, marca: true, logoUrl: true } },
            },
          },
          sets: {
            orderBy: { numero: "asc" },
            select: { juegosLocal: true, juegosVisitante: true },
          },
          alineacion: {
            select: {
              jugadorId: true,
              lado: true,
              jugador: { select: { nombre: true, apellido: true } },
            },
          },
        },
      }),
      db.jugador.findMany({
        where: { equipo: { edicionId: edicion.id }, estado: "APROBADO" },
        orderBy: { nombre: "asc" },
        select: { id: true, equipoId: true, nombre: true, apellido: true },
      }),
      db.edicion.findUnique({
        where: { id: edicion.id },
        select: { horasBloques: true },
      }),
      db.equipo.findMany({
        where: { edicionId: edicion.id, situacion: "APROBADO" },
        orderBy: [{ empresa: { nombre: "asc" } }, { sufijo: "asc" }],
        select: {
          id: true,
          categoriaId: true,
          sufijo: true,
          empresa: { select: { nombre: true, marca: true } },
        },
      }),
    ]);

    const equiposPorCategoria: Record<number, { id: number; nombre: string }[]> = {};
    for (const eq of equiposEd) {
      const lista = (equiposPorCategoria[eq.categoriaId] ??= []);
      lista.push({ id: eq.id, nombre: nombreEquipo(eq) });
    }

    const jugadoresPorEquipo: Record<number, JugadorOpcion[]> = {};
    for (const j of jugadoresAprobados) {
      const lista = (jugadoresPorEquipo[j.equipoId] ??= []);
      lista.push({
        id: j.id,
        nombre: j.apellido ? `${j.nombre} ${j.apellido}` : j.nombre,
      });
    }

    const gruposPorCat = new Map<number, Set<string>>();
    for (const r of rows) {
      if (r.fase !== "GRUPOS") continue;
      const set = gruposPorCat.get(r.categoriaId) ?? new Set<string>();
      set.add(r.grupo || "A");
      gruposPorCat.set(r.categoriaId, set);
    }

    // Agrupa D1/D2(/D3) en una sola tarjeta por serie y separa el tie-break de desempate en Regiones.
    const seriesMap = new Map<string, PartidoHorarioCaracas>();
    for (const r of rows) {
      const clave =
        r.localId != null && r.visitanteId != null && r.serieId
          ? `${r.serieId}|${r.localId}|${r.visitanteId}`
          : `ROW|${r.id}`;

      if (r.etiqueta === ETIQUETA_TIEBREAK_DESEMPATE) {
        const tbSet = r.sets[0];
        const existenteTb = seriesMap.get(clave);
        if (existenteTb && tbSet) {
          existenteTb.tiebreak = {
            local: tbSet.juegosLocal,
            visitante: tbSet.juegosVisitante,
            ganadorId: r.ganadorId,
          };
        }
        continue;
      }
      const duelo = {
        orden: (r.ordenEnSerie === 2 || r.ordenEnSerie === 3 ? r.ordenEnSerie : 1) as
          | 1
          | 2
          | 3,
        situacion: r.situacion,
        ganadorId: r.ganadorId,
        localJugadoresIds: r.alineacion
          .filter((a) => a.lado === "LOCAL")
          .map((a) => a.jugadorId),
        visitanteJugadoresIds: r.alineacion
          .filter((a) => a.lado === "VISITANTE")
          .map((a) => a.jugadorId),
        sets: r.sets.map((s) => ({
          local: s.juegosLocal,
          visitante: s.juegosVisitante,
        })),
      };

      const nombresSerie: Record<number, string> = {};
      for (const a of r.alineacion) {
        const nom = a.jugador.apellido ? `${a.jugador.nombre} ${a.jugador.apellido}` : a.jugador.nombre;
        nombresSerie[a.jugadorId] = nom;
      }

      const existente = seriesMap.get(clave);
      if (existente) {
        existente.duelos.push(duelo);
        existente.nombresHistoricos = { ...existente.nombresHistoricos, ...nombresSerie };
        if (!existente.cancha && r.cancha) existente.cancha = r.cancha;
      } else {
        seriesMap.set(clave, {
          id: r.id,
          categoriaId: r.categoriaId,
          categoriaNombre: r.categoria.nombre,
          grupo: r.grupo || "A",
          multiplesGrupos: (gruposPorCat.get(r.categoriaId)?.size ?? 0) > 1,
          jornada: r.jornada,
          hora: r.hora,
          cancha: r.cancha,
          fase: r.fase === "ELIMINATORIA" ? "ELIMINATORIA" : "GRUPOS",
          etiqueta: r.etiqueta,
          situacion: r.situacion,
          localId: r.localId,
          localNombre: r.local ? nombreEquipo(r.local) : null,
          localLogo: r.local ? (r.local.logoUrl ?? r.local.empresa.logoUrl) : null,
          visitanteId: r.visitanteId,
          visitanteNombre: r.visitante ? nombreEquipo(r.visitante) : null,
          visitanteLogo: r.visitante
            ? (r.visitante.logoUrl ?? r.visitante.empresa.logoUrl)
            : null,
          reglaLocal: r.reglaLocal,
          reglaVisitante: r.reglaVisitante,
          ganadorId: r.ganadorId,
          duelos: [duelo],
          nombresHistoricos: nombresSerie,
        });
      }
    }

    return (
      <div className="-mx-4 -my-5 flex min-h-[calc(100dvh-52px)] flex-col sm:-mx-7 sm:-my-6">
        <HorariosGrillaCaracasView
          edicionId={edicion.id}
          edicionNombre={edicion.ciudad}
          formato={edicion.formato === "CARACAS" ? "CARACAS" : "INTERIOR"}
          horasBloques={edicionMeta?.horasBloques ?? []}
          sedeNombre={sede?.nombre ?? "Sede principal"}
          totalCanchas={sede?.canchas && sede.canchas > 0 ? sede.canchas : 5}
          soloLectura={soloLecturaParaMesa(sesion.rol, edicion.situacion)}
          partidos={[...seriesMap.values()]}
          jugadoresPorEquipo={jugadoresPorEquipo}
          equiposPorCategoria={equiposPorCategoria}
          jornadaInicial={uno(q.jornada)}
        />
      </div>
    );
  }

  const fechaInicioIso = edicion.fechaInicio.toISOString().slice(0, 10);
  const fechaFinIso = edicion.fechaFin.toISOString().slice(0, 10);

  return (
    <div className="-mx-4 -my-5 flex min-h-[calc(100dvh-52px)] flex-col sm:-mx-7 sm:-my-6">
      {!grillaPublicada && (
        <p
          role="status"
          className="mx-4 mt-3 rounded-xl border px-4 py-3 text-sm font-bold sm:mx-7"
          style={{ background: "var(--lep-surface-muted)", borderColor: "var(--lep-border-strong)", color: "var(--lep-navy)" }}
        >
          Las jornadas aún no están publicadas.{" "}
          <Link href={`/admin/jornadas?edicion=${edicion.id}`} className="underline">Ir a Jornadas</Link>
        </p>
      )}
      <GrillaView
        key={`${edicion.id}:${filtrosIniciales.equipoId}:${filtrosIniciales.cat}:${filtrosIniciales.grp}:${filtrosIniciales.estado}:${filtrosIniciales.fecha}:${filtrosIniciales.partidoId}:${filtrosIniciales.serieId}:${filtrosIniciales.conflictos ? 1 : 0}:${filtrosIniciales.sinUbicar ? 1 : 0}`}
        edicionId={edicion.id}
        edicionNombre={edicion.ciudad}
        fechaInicioEdicion={fechaInicioIso}
        fechaFinEdicion={fechaFinIso}
        sedeId={sede?.id ?? 1}
        sedeNombre={sede?.nombre ?? "Sede principal"}
        canchasSedeDefault={sede?.canchas && sede.canchas > 0 ? sede.canchas : 4}
        usuario={sesion.usuario}
        soloLectura={soloLecturaParaMesa(sesion.rol, edicion.situacion)}
        categorias={categorias}
        tableros={tableros}
        bloquesIniciales={bloques}
        nominaInicial={nominaBD}
        filtrosIniciales={filtrosIniciales}
      />
    </div>
  );
}

export default function HorariosFase2({ searchParams }: PageProps<"/admin/fase2/horarios">) {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <HorariosContenido searchParams={searchParams} />
    </Suspense>
  );
}
