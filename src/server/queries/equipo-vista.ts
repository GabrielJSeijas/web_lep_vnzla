import "server-only";

import type { PartidoFixtureEquipo } from "@/components/jornadas/DrawerFixtureEquipo";
import type {
  CategoriaConGruposEquipo,
  DueloDetalleEquipo,
  JugadorNominaEquipo,
  MiEquipo,
  SerieDetalleEquipo,
  SerieResumenEquipo,
} from "@/lib/equipo/contratos";
import { nombreEquipo } from "@/lib/formato";
import {
  ETIQUETA_TIEBREAK_DESEMPATE,
  normalizarFormatoTorneo,
  partidosPorSerieDe,
} from "@/lib/jornadas/formato-torneo";
import { computeStandings } from "@/server/services/standings";
import { db } from "../db";

// Consultas de solo lectura para las vistas Mi Equipo y Mis Rivales.
// Archivo separado de src/server/queries/equipo.ts para evitar conflictos
// mientras Gabriel implementa el shell y la pestaña Torneo.
// Reglas estrictas: solo select explícito, sin campos personales privados y
// alcance siempre acotado a Equipo.usuarioId de la sesión actual.

function logoDeEquipo(e: {
  logoUrl: string | null;
  empresa: { logoUrl: string | null };
}): string | null {
  return e.logoUrl ?? e.empresa.logoUrl ?? null;
}

function nombreCompletoJugador(j: {
  nombre: string;
  apellido: string | null;
}): string {
  return [j.nombre.trim(), j.apellido?.trim() ?? ""].filter(Boolean).join(" ");
}

function isoFecha(fecha: Date | null): string | null {
  return fecha ? fecha.toISOString().slice(0, 10) : null;
}

function claveSerie(p: {
  id: number;
  serieId: string | null;
  categoriaId: number;
  grupo: string;
  jornada: number;
  localId: number | null;
  visitanteId: number | null;
}): string {
  if (p.serieId) return p.serieId;
  return `P-${p.categoriaId}-${p.grupo}-J${p.jornada}-${p.localId ?? "x"}-${p.visitanteId ?? "x"}-${p.id}`;
}

export async function getMiEquipoVista(usuarioId: number): Promise<MiEquipo | null> {
  const e = await db.equipo.findUnique({
    where: { usuarioId },
    select: {
      id: true,
      sufijo: true,
      grupo: true,
      logoUrl: true,
      situacion: true,
      categoriaId: true,
      edicionId: true,
      posicionFinal: true,
      empresa: { select: { nombre: true, marca: true, logoUrl: true } },
      categoria: { select: { id: true, nombre: true, codigo: true } },
      edicion: {
        select: {
          id: true,
          ciudad: true,
          numero: true,
          temporada: true,
          formato: true,
          situacion: true,
          estadoJornadas: true,
          estado: { select: { nombre: true } },
        },
      },
    },
  });
  if (!e) return null;

  const gruposDistintos = await db.equipo.findMany({
    where: {
      edicionId: e.edicionId,
      categoriaId: e.categoriaId,
      situacion: { in: ["APROBADO", "RETIRADO"] },
    },
    distinct: ["grupo"],
    select: { grupo: true },
  });

  return {
    id: e.id,
    nombre: nombreEquipo(e),
    sufijo: e.sufijo,
    grupo: e.grupo,
    logoUrl: logoDeEquipo(e),
    situacion: e.situacion,
    categoriaId: e.categoriaId,
    edicionId: e.edicionId,
    posicionFinal: e.posicionFinal,
    multiplesGruposEnCategoria: gruposDistintos.length > 1,
    empresa: e.empresa,
    categoria: e.categoria,
    edicion: {
      id: e.edicion.id,
      ciudad: e.edicion.ciudad,
      numero: e.edicion.numero,
      temporada: e.edicion.temporada,
      formato: normalizarFormatoTorneo(e.edicion.formato),
      situacion: e.edicion.situacion,
      estadoJornadas: e.edicion.estadoJornadas,
      estado: e.edicion.estado,
    },
  };
}

export async function getMiNominaVista(
  equipoId: number,
): Promise<JugadorNominaEquipo[]> {
  const filas = await db.jugador.findMany({
    where: { equipoId },
    orderBy: [{ estado: "asc" }, { nombre: "asc" }, { id: "asc" }],
    select: {
      id: true,
      nombre: true,
      apellido: true,
      estado: true,
      notaRechazo: true,
    },
  });
  return filas.map((j) => ({
    id: j.id,
    nombre: nombreCompletoJugador(j),
    estado: j.estado,
    notaRechazo: j.notaRechazo,
  }));
}

export async function getDatosTorneoParaMiEquipo(mi: MiEquipo): Promise<{
  grupos: CategoriaConGruposEquipo[];
  series: SerieResumenEquipo[];
  detallesPorPartidoId: Record<number, SerieDetalleEquipo>;
  fixturePorEquipo: Record<number, PartidoFixtureEquipo[]>;
}> {
  if (mi.edicion.estadoJornadas !== "PUBLICADAS") {
    return {
      grupos: [],
      series: [],
      detallesPorPartidoId: {},
      fixturePorEquipo: {},
    };
  }

  const [equiposDb, partidosDb] = await Promise.all([
    db.equipo.findMany({
      where: {
        edicionId: mi.edicionId,
        situacion: { in: ["APROBADO", "RETIRADO"] },
      },
      orderBy: [{ categoria: { orden: "asc" } }, { grupo: "asc" }, { id: "asc" }],
      select: {
        id: true,
        categoriaId: true,
        grupo: true,
        sufijo: true,
        situacion: true,
        logoUrl: true,
        empresa: { select: { nombre: true, marca: true, logoUrl: true } },
        categoria: { select: { id: true, nombre: true, codigo: true, orden: true } },
      },
    }),
    db.partido.findMany({
      where: {
        edicionId: mi.edicionId,
        esVigente: true,
        estadoLlave: "OFICIAL",
      },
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
        fecha: true,
        hora: true,
        cancha: true,
        fase: true,
        ronda: true,
        etiqueta: true,
        situacion: true,
        localId: true,
        visitanteId: true,
        reglaLocal: true,
        reglaVisitante: true,
        ganadorId: true,
        local: {
          select: {
            id: true,
            sufijo: true,
            logoUrl: true,
            empresa: { select: { nombre: true, marca: true, logoUrl: true } },
          },
        },
        visitante: {
          select: {
            id: true,
            sufijo: true,
            logoUrl: true,
            empresa: { select: { nombre: true, marca: true, logoUrl: true } },
          },
        },
        sets: {
          orderBy: { numero: "asc" },
          select: {
            numero: true,
            juegosLocal: true,
            juegosVisitante: true,
            superTiebreak: true,
          },
        },
        alineacion: {
          orderBy: { id: "asc" },
          select: {
            lado: true,
            jugador: { select: { nombre: true, apellido: true } },
          },
        },
      },
    }),
  ]);

  const categoriasMap = new Map<
    number,
    { id: number; nombre: string; codigo: string; orden: number; gruposSet: Set<string> }
  >();
  const equiposPorCatGrupo = new Map<string, typeof equiposDb>();
  const logoPorEquipoId = new Map<number, string | null>();
  const nombrePorEquipoId = new Map<number, string>();

  for (const e of equiposDb) {
    const nombre = nombreEquipo(e);
    const logo = logoDeEquipo(e);
    nombrePorEquipoId.set(e.id, nombre);
    logoPorEquipoId.set(e.id, logo);

    let cat = categoriasMap.get(e.categoriaId);
    if (!cat) {
      cat = {
        id: e.categoria.id,
        nombre: e.categoria.nombre,
        codigo: e.categoria.codigo,
        orden: e.categoria.orden,
        gruposSet: new Set<string>(),
      };
      categoriasMap.set(e.categoriaId, cat);
    }
    cat.gruposSet.add(e.grupo);

    const k = `${e.categoriaId}:${e.grupo}`;
    const arr = equiposPorCatGrupo.get(k) ?? [];
    arr.push(e);
    equiposPorCatGrupo.set(k, arr);
  }

  // 1) Calcular tablas de cada grupo usando computeStandings con soporte de supertie de desempate.
  const grupos: CategoriaConGruposEquipo[] = [];
  const categoriasOrdenadas = [...categoriasMap.values()].sort(
    (a, b) => a.orden - b.orden,
  );

  for (const cat of categoriasOrdenadas) {
    const letras = [...cat.gruposSet].sort();
    const multiplesGrupos = letras.length > 1;
    const gruposDeCat = letras.map((letra) => {
      const listaEq = equiposPorCatGrupo.get(`${cat.id}:${letra}`) ?? [];
      const partidosGrupo = partidosDb.filter(
        (p) =>
          p.categoriaId === cat.id &&
          p.grupo === letra &&
          p.fase === "GRUPOS" &&
          p.localId != null &&
          p.visitanteId != null,
      );

      const filas = computeStandings(
        listaEq.map((e) => ({
          id: e.id,
          nombre: nombrePorEquipoId.get(e.id) ?? "",
          retirado: e.situacion === "RETIRADO",
        })),
        partidosGrupo.map((p) => ({
          localId: p.localId!,
          visitanteId: p.visitanteId!,
          jornada: p.jornada,
          serieId: p.serieId ?? undefined,
          situacion: p.situacion,
          ganadorId: p.ganadorId,
          sets: p.sets.map((s) => ({
            juegosLocal: s.juegosLocal,
            juegosVisitante: s.juegosVisitante,
          })),
          esTiebreakDesempate: p.etiqueta === ETIQUETA_TIEBREAK_DESEMPATE,
        })),
      );

      return {
        letra,
        filas: filas.map((f, idx) => ({
          equipoId: f.equipoId,
          nombre: f.equipo,
          logoUrl: logoPorEquipoId.get(f.equipoId) ?? null,
          posicion: idx + 1,
          pj: f.jugados,
          pg: f.ganados,
          pp: f.perdidos,
          sg: f.seriesGanadas,
          sf: f.setsFavor,
          sc: f.setsContra,
          gf: f.juegosFavor,
          gc: f.juegosContra,
          puntos: f.puntos,
          retirado: f.retirado,
        })),
      };
    });

    grupos.push({
      id: cat.id,
      nombre: cat.nombre,
      codigo: cat.codigo,
      multiplesGrupos,
      grupos: gruposDeCat,
    });
  }

  // 2) Agrupar partidos en series (ordenEnSerie === 1 como base).
  const porSerie = new Map<string, typeof partidosDb>();
  for (const p of partidosDb) {
    const k = claveSerie(p);
    const arr = porSerie.get(k) ?? [];
    arr.push(p);
    porSerie.set(k, arr);
  }

  const maxDuelos = partidosPorSerieDe(mi.edicion.formato);
  const series: SerieResumenEquipo[] = [];
  const detallesPorPartidoId: Record<number, SerieDetalleEquipo> = {};
  const fixturePorEquipo: Record<number, PartidoFixtureEquipo[]> = {};

  const pushFixture = (eqId: number, item: PartidoFixtureEquipo) => {
    const arr = fixturePorEquipo[eqId] ?? [];
    arr.push(item);
    fixturePorEquipo[eqId] = arr;
  };

  for (const lista of porSerie.values()) {
    const ordenados = [...lista].sort(
      (a, b) => a.ordenEnSerie - b.ordenEnSerie || a.id - b.id,
    );
    const base = ordenados[0]!;
    const catMeta = categoriasMap.get(base.categoriaId);
    const multiplesGrupos = (catMeta?.gruposSet.size ?? 1) > 1;

    const tbRow =
      ordenados.find((p) => p.etiqueta === ETIQUETA_TIEBREAK_DESEMPATE) ?? null;
    const duelosRows = ordenados.filter(
      (p) => p.etiqueta !== ETIQUETA_TIEBREAK_DESEMPATE,
    );

    const duelos: DueloDetalleEquipo[] = duelosRows.map((d, idx) => ({
      orden: d.ordenEnSerie || idx + 1,
      situacion: d.situacion,
      ganadorId: d.ganadorId,
      localJugadores: d.alineacion
        .filter((a) => a.lado === "LOCAL")
        .map((a) => nombreCompletoJugador(a.jugador)),
      visitanteJugadores: d.alineacion
        .filter((a) => a.lado === "VISITANTE")
        .map((a) => nombreCompletoJugador(a.jugador)),
      sets: d.sets.map((s) => ({
        numero: s.numero,
        juegosLocal: s.juegosLocal,
        juegosVisitante: s.juegosVisitante,
        superTiebreak: s.superTiebreak,
      })),
    }));

    const gLocal = duelosRows.filter(
      (d) =>
        (d.situacion === "JUGADO" || d.situacion === "WO") &&
        base.localId != null &&
        d.ganadorId === base.localId,
    ).length;
    const gVis = duelosRows.filter(
      (d) =>
        (d.situacion === "JUGADO" || d.situacion === "WO") &&
        base.visitanteId != null &&
        d.ganadorId === base.visitanteId,
    ).length;
    const cerrados = duelosRows.filter(
      (d) => d.situacion === "JUGADO" || d.situacion === "WO",
    ).length;
    const todosAnulados =
      duelosRows.length > 0 && duelosRows.every((d) => d.situacion === "ANULADO");

    let situacionSerie: SerieResumenEquipo["situacion"] = "PROGRAMADO";
    if (todosAnulados) {
      situacionSerie = "ANULADO";
    } else if (cerrados >= Math.min(maxDuelos, duelosRows.length) && cerrados > 0) {
      // En series de 1 solo partido (antes de expandir), usar su situación real.
      const hayJugado = duelosRows.some((d) => d.situacion === "JUGADO");
      situacionSerie = hayJugado ? "JUGADO" : "WO";
    }

    const tieneTiebreakDesempate = tbRow != null;
    const ganadorTiebreakId = tbRow?.ganadorId ?? null;

    let ganadorId: number | null = null;
    if (situacionSerie === "JUGADO" || situacionSerie === "WO") {
      if (gLocal > gVis) ganadorId = base.localId;
      else if (gVis > gLocal) ganadorId = base.visitanteId;
      else if (gLocal === gVis && ganadorTiebreakId != null) {
        ganadorId = ganadorTiebreakId;
      }
    }

    const marcador = cerrados > 0 ? `${gLocal}–${gVis}` : null;
    const localNombre = base.local ? nombreEquipo(base.local) : null;
    const localLogo = base.local ? logoDeEquipo(base.local) : null;
    const visitanteNombre = base.visitante ? nombreEquipo(base.visitante) : null;
    const visitanteLogo = base.visitante ? logoDeEquipo(base.visitante) : null;

    const resumen: SerieResumenEquipo = {
      partidoId: base.id,
      serieId: base.serieId,
      categoriaId: base.categoriaId,
      categoriaNombre: catMeta?.nombre ?? "",
      grupo: base.grupo,
      multiplesGrupos,
      jornada: base.jornada,
      fecha: isoFecha(base.fecha),
      hora: base.hora,
      cancha: base.cancha,
      fase: base.fase,
      ronda: base.ronda,
      etiqueta: base.etiqueta,
      situacion: situacionSerie,
      localId: base.localId,
      localNombre,
      localLogo,
      visitanteId: base.visitanteId,
      visitanteNombre,
      visitanteLogo,
      reglaLocal: base.reglaLocal,
      reglaVisitante: base.reglaVisitante,
      ganadorId,
      marcador,
      tieneTiebreakDesempate,
      ganadorTiebreakId,
    };

    series.push(resumen);

    const tbSet = tbRow?.sets[0] ?? null;
    detallesPorPartidoId[base.id] = {
      ...resumen,
      formato: mi.edicion.formato,
      duelos,
      tiebreakDesempate: tbRow
        ? {
            situacion: tbRow.situacion,
            ganadorId: tbRow.ganadorId,
            juegosLocal: tbSet?.juegosLocal ?? null,
            juegosVisitante: tbSet?.juegosVisitante ?? null,
          }
        : null,
    };

    // Alimentar DrawerFixtureEquipo con los partidos desde la perspectiva de cada lado.
    if (base.localId != null) {
      const res: PartidoFixtureEquipo["resultado"] =
        situacionSerie === "PROGRAMADO" || situacionSerie === "ANULADO"
          ? "PENDIENTE"
          : ganadorId === base.localId
            ? "GANADO"
            : ganadorId != null
              ? "PERDIDO"
              : "EMPATE";
      pushFixture(base.localId, {
        id: base.id,
        jornada: base.jornada,
        hora: base.hora,
        cancha: base.cancha,
        fase: base.fase,
        etiqueta: base.etiqueta,
        rivalNombre: visitanteNombre,
        rivalLogo: visitanteLogo,
        marcador,
        resultado: res,
      });
    }
    if (base.visitanteId != null) {
      const res: PartidoFixtureEquipo["resultado"] =
        situacionSerie === "PROGRAMADO" || situacionSerie === "ANULADO"
          ? "PENDIENTE"
          : ganadorId === base.visitanteId
            ? "GANADO"
            : ganadorId != null
              ? "PERDIDO"
              : "EMPATE";
      pushFixture(base.visitanteId, {
        id: base.id,
        jornada: base.jornada,
        hora: base.hora,
        cancha: base.cancha,
        fase: base.fase,
        etiqueta: base.etiqueta,
        rivalNombre: localNombre,
        rivalLogo: localLogo,
        marcador: cerrados > 0 ? `${gVis}–${gLocal}` : null,
        resultado: res,
      });
    }
  }

  series.sort((a, b) => a.jornada - b.jornada || a.partidoId - b.partidoId);

  return {
    grupos,
    series,
    detallesPorPartidoId,
    fixturePorEquipo,
  };
}
