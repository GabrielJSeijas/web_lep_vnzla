import "server-only";
import { hoyVE } from "@/lib/fechas";
import { db } from "../../db";
import { listarEventos } from "../../queries/fase2";
import { jugadoresPorRevisar } from "./equipos";

export type DatosResumen = {
  preNuevas: number;
  ultimasPre: { id: number; empresa: string; logoUrl: string | null; categorias: string[]; creadaEn: string }[];
  equiposAprobados: number;
  cupo: number | null;
  jugadoresPorRevisar: number;
  bolsaPendiente: number;
  hayGrilla: boolean;
  /** Series distintas con al menos un duelo pendiente hoy. */
  partidosHoyPendientes: number;
  proximaFecha: string | null;
  proximaJornada: number | null;
  /** Series distintas oficiales sin bloque horario asignado. */
  sinUbicar: number;
  /** Series distintas con conflicto pendiente (`CONFLICTO_PENDIENTE`). */
  conflictos: number;
  /** Partidos resueltos por W.O. vigentes y oficiales. */
  partidosWO: number;
  movimientos24h: number;
  agendaHoy: { id: number; hora: string | null; cancha: string | null; local: string; visitante: string }[];
  ultimosTickets: { id: string; tipo: string; usuario: string; creadoEn: string; motivo: string }[];
  totalTickets: number;
  equiposParticipantes: number;
  /** Series distintas con al menos un duelo disputado (`JUGADO` / `WO`). */
  partidosDisputados: number;
  campeones: { categoria: string; campeon: string | null; segundo: string | null }[];
};

const nombre = (e: { sufijo: string; empresa: { nombre: string; marca: string | null } }) => `${e.empresa.marca || e.empresa.nombre}${e.sufijo ? ` ${e.sufijo}` : ""}`;
const contarSeries = (filas: { id: number; serieId: string | null }[]) =>
  new Set(filas.map((f) => f.serieId ?? `p:${f.id}`)).size;

/** Todo lo que necesita el Resumen, SIEMPRE filtrado por la parada activa. */
export async function datosResumen(edicion: {
  id: number;
  estadoId: number;
  cupoEquipos: number | null;
  formato?: string;
  estadoJornadas?: string;
}): Promise<DatosResumen> {
  const id = edicion.id;
  const hoy = new Date(`${hoyVE()}T00:00:00.000Z`);
  const vigentes = { edicionId: id, esVigente: true, situacion: { not: "ANULADO" as const } };
  const oficiales = { ...vigentes, estadoLlave: "OFICIAL" as const };

  const [
    preNuevas,
    ultimas,
    aprobados,
    bolsa,
    programados,
    hoyPendFilas,
    proxima,
    sinUbicarFilas,
    conflictoFilas,
    agenda,
    tickets,
    jugadosFilas,
    partidosWO,
    posiciones,
    porRevisar,
    equiposParticipantes,
    todosOficiales,
  ] = await Promise.all([
    db.preinscripcion.count({ where: { edicionId: id, situacion: "NUEVA" } }),
    db.preinscripcion.findMany({ where: { edicionId: id, situacion: "NUEVA" }, orderBy: { creadaEn: "desc" }, take: 5, select: { id: true, empresa: true, categorias: true, creadaEn: true, empresaRef: { select: { logoUrl: true } } } }),
    db.equipo.count({ where: { edicionId: id, situacion: "APROBADO" } }),
    db.publicacionBolsa.count({
      where: {
        aprobada: false,
        caducaEn: { gt: new Date() },
        OR: [{ edicionId: id }, { edicionId: null, estadoId: edicion.estadoId }],
      },
    }),
    db.partido.count({ where: { ...oficiales, bloqueHorarioId: { not: null } } }),
    db.partido.findMany({ where: { ...oficiales, fecha: hoy, situacion: "PROGRAMADO" }, select: { id: true, serieId: true } }),
    db.partido.findFirst({ where: { ...oficiales, fecha: { gt: hoy }, situacion: "PROGRAMADO" }, orderBy: { fecha: "asc" }, select: { fecha: true } }),
    db.partido.findMany({
      where: { ...oficiales, situacion: "PROGRAMADO", cancha: null },
      select: { id: true, serieId: true },
    }),
    db.partido.findMany({ where: { ...oficiales, estadoConflicto: "CONFLICTO_PENDIENTE" }, select: { id: true, serieId: true } }),
    db.partido.findMany({
      where: { ...oficiales, fecha: hoy },
      orderBy: [{ hora: "asc" }, { cancha: "asc" }],
      take: 5,
      select: { id: true, hora: true, cancha: true, local: { select: { sufijo: true, empresa: { select: { nombre: true, marca: true } } } }, visitante: { select: { sufijo: true, empresa: { select: { nombre: true, marca: true } } } } },
    }),
    listarEventos({ edicionId: id, pagina: 1, porPagina: 5 }),
    db.partido.findMany({ where: { edicionId: id, esVigente: true, estadoLlave: "OFICIAL", situacion: { in: ["JUGADO", "WO"] } }, select: { id: true, serieId: true } }),
    db.partido.count({ where: { edicionId: id, esVigente: true, estadoLlave: "OFICIAL", situacion: "WO" } }),
    db.equipo.findMany({ where: { edicionId: id, posicionFinal: { in: [1, 2] } }, select: { posicionFinal: true, sufijo: true, empresa: { select: { nombre: true, marca: true } }, categoria: { select: { nombre: true, orden: true } } } }),
    jugadoresPorRevisar(id),
    db.equipo.count({ where: { edicionId: id, situacion: { not: "RETIRADO" } } }),
    db.partido.findMany({
      where: oficiales,
      select: { id: true, jornada: true, serieId: true, situacion: true },
    }),
  ]);

  const hace24h = Date.now() - 24 * 3600_000;
  const recientes = await listarEventos({ edicionId: id, pagina: 1, porPagina: 200 });
  const porCat = new Map<string, { categoria: string; orden: number; campeon: string | null; segundo: string | null }>();
  for (const p of posiciones) {
    const fila = porCat.get(p.categoria.nombre) ?? { categoria: p.categoria.nombre, orden: p.categoria.orden, campeon: null, segundo: null };
    if (p.posicionFinal === 1) fila.campeon = nombre(p);
    else fila.segundo = nombre(p);
    porCat.set(p.categoria.nombre, fila);
  }

  const requeridosPorSerie = edicion.formato === "CARACAS" ? 3 : 2;
  const seriesPorJornada = new Map<number, Map<string, { cerrados: number; programados: number }>>();
  for (const p of todosOficiales) {
    const mapaJ = seriesPorJornada.get(p.jornada) ?? new Map<string, { cerrados: number; programados: number }>();
    const claveS = p.serieId ?? `p:${p.id}`;
    const est = mapaJ.get(claveS) ?? { cerrados: 0, programados: 0 };
    if (p.situacion === "JUGADO" || p.situacion === "WO") est.cerrados += 1;
    else if (p.situacion === "PROGRAMADO") est.programados += 1;
    mapaJ.set(claveS, est);
    seriesPorJornada.set(p.jornada, mapaJ);
  }
  const jornadasOrdenadas = [...seriesPorJornada.keys()].sort((a, b) => a - b);
  const proximaJornada =
    jornadasOrdenadas.find((j) => {
      const mapaJ = seriesPorJornada.get(j)!;
      for (const est of mapaJ.values()) {
        if (est.programados > 0 || est.cerrados < requeridosPorSerie) return true;
      }
      return false;
    }) ?? null;

  return {
    preNuevas,
    ultimasPre: ultimas.map((p) => ({ id: p.id, empresa: p.empresa, logoUrl: p.empresaRef?.logoUrl ?? null, categorias: p.categorias, creadaEn: p.creadaEn.toISOString() })),
    equiposAprobados: aprobados,
    cupo: edicion.cupoEquipos,
    jugadoresPorRevisar: porRevisar,
    bolsaPendiente: bolsa,
    hayGrilla: edicion.estadoJornadas === "PUBLICADAS" || programados > 0,
    partidosHoyPendientes: contarSeries(hoyPendFilas),
    proximaFecha: proxima?.fecha ? proxima.fecha.toISOString().slice(0, 10) : null,
    proximaJornada,
    sinUbicar: contarSeries(sinUbicarFilas),
    conflictos: contarSeries(conflictoFilas),
    partidosWO,
    movimientos24h: recientes.items.filter((e) => e.creadoEn.getTime() >= hace24h).length,
    agendaHoy: agenda.map((p) => ({
      id: p.id,
      hora: p.hora,
      cancha: p.cancha,
      local: p.local ? nombre(p.local) : "Por definir",
      visitante: p.visitante ? nombre(p.visitante) : "Por definir",
    })),
    ultimosTickets: tickets.items.map((t) => ({ id: t.id, tipo: t.tipo, usuario: t.usuario, creadoEn: t.creadoEn.toISOString(), motivo: t.motivo })),
    totalTickets: tickets.total,
    equiposParticipantes,
    partidosDisputados: contarSeries(jugadosFilas),
    campeones: [...porCat.values()].sort((a, b) => a.orden - b.orden).map(({ categoria, campeon, segundo }) => ({ categoria, campeon, segundo })),
  };
}
