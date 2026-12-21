"use client";

import type { BloqueHorario, PartidoFase2, RondaEliminatoria, TableroFase2 } from "@/lib/fase2/tipos";
import type { Resultado } from "@/lib/resultado";
import {
  archivarBorradorEliminatoriaAction,
  asignarBloqueYCanchaAction,
  descartarBorrador,
  descartarGruposBloqueAction,
  generarBorradorEliminatoriaAction,
  generarBorradorGruposBloqueAction,
  generarSiguienteRondaAction,
  guardarMarcador,
  planificarGrillaAction,
  publicarEliminatoria,
  publicarGruposBloqueAction,
  reabrirLlaveEliminatoriaAction,
  reasignarCruceBorradorMismaJornadaAction,
  recalcularGruposAfectadosAction,
  registrarJugadorExpressAction,
  restaurarVersionLlaveAction,
} from "@/server/actions/admin/fase2";
import type {
  BloqueHorarioOverlay,
  ConfigGrupoCategoria,
  ConfigHorariosParada,
  DueloSerie,
  EstadoConflictoSerie,
  GrupoBorrador,
  JugadorNomina,
  PosicionJugador,
  SerieTorneo,
  SetMarcador,
} from "./tipos";
import {
  DURACION_PARTIDO_DEFAULT_MIN,
  generarBloquesDelDia,
  repartirEquiposEnGrupos,
  sumarMinutosHora,
} from "./utilidades";

function isoFecha(d: Date | string | null): string | null {
  if (!d) return null;
  if (typeof d === "string") return d.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function normalizarOrden(orden?: number): 1 | 2 | 3 {
  if (orden === 2) return 2;
  if (orden === 3) return 3;
  return 1;
}

function normalizarConflicto(valor?: PartidoFase2["estadoConflicto"]): EstadoConflictoSerie {
  if (valor === "CONFLICTO_PENDIENTE") return "CONFLICTO_PENDIENTE";
  if (valor === "EXCEPCION_CONFIRMADA") return "EXCEPCION_CONFIRMADA";
  return "NINGUNO";
}

function mapearDueloDesdePartido(
  p: PartidoFase2,
  horaInicioSerie: string | null,
  duracionPartidoMin: number,
): DueloSerie {
  const orden = normalizarOrden(p.ordenEnSerie);
  const localIds = p.jugadoresLocalIds ?? [];
  const visIds = p.jugadoresVisitanteIds ?? [];
  const sinAlineacion =
    p.situacion === "JUGADO" && (localIds.length < 2 || visIds.length < 2);
  return {
    id: p.id,
    orden,
    horaEstimada:
      p.hora ??
      (horaInicioSerie
        ? sumarMinutosHora(horaInicioSerie, (orden - 1) * duracionPartidoMin)
        : null),
    situacion: p.situacion,
    ganadorId: p.ganadorId,
    sets: p.sets,
    jugadoresLocalIds: localIds,
    jugadoresVisitanteIds: visIds,
    sinAlineacion,
  };
}

/**
 * Construye `SerieTorneo[]` exclusivamente desde filas reales de PostgreSQL (`TableroFase2` + `BloqueHorario[]`),
 * agrupando los duelos `D1/D2/D3` por `Partido.serieId` (fallback `p:${id}` solo para filas previas sin `serieId`).
 */
export function construirSeriesDesdeTablero(params: {
  edicionId: number;
  tablero: TableroFase2;
  bloques: BloqueHorario[];
  duracionPartidoMin?: number;
  versionEliminatoria?: number;
}): SerieTorneo[] {
  const { edicionId, tablero, bloques } = params;
  const catId = tablero.categoria.id;
  const catNombre = tablero.categoria.nombre;
  const durPartido = params.duracionPartidoMin ?? DURACION_PARTIDO_DEFAULT_MIN;

  const bloquesMap = new Map<number, BloqueHorarioOverlay>();
  for (const b of bloques) {
    bloquesMap.set(b.id, { ...b, fecha: isoFecha(b.fecha) ?? "" });
  }

  const out: SerieTorneo[] = [];

  // Agrupar partidos vigentes de GRUPOS por serieId real
  const partidosGrupos = tablero.partidos.filter((p) => p.fase === "GRUPOS" && p.esVigente);
  const gruposMap = new Map<string, PartidoFase2[]>();
  for (const p of partidosGrupos) {
    const key = p.serieId ?? `p:${p.id}`;
    const lista = gruposMap.get(key) ?? [];
    lista.push(p);
    gruposMap.set(key, lista);
  }

  for (const [serieId, duelosDb] of gruposMap.entries()) {
    const ordenados = [...duelosDb].sort(
      (a, b) => (a.ordenEnSerie ?? 1) - (b.ordenEnSerie ?? 1) || a.id - b.id,
    );
    const ref = ordenados[0];
    const bloque = ref.bloqueHorarioId !== null ? bloquesMap.get(ref.bloqueHorarioId) : undefined;
    const horaInicio = bloque?.horaInicio ?? ref.hora;
    out.push({
      id: serieId,
      edicionId,
      categoriaId: catId,
      categoriaNombre: catNombre,
      fase: "GRUPOS",
      grupo: ref.grupo ?? "A",
      jornada: ref.jornada,
      ronda: null,
      etiquetaLlave: null,
      siguienteSerieId: null,
      slotSiguiente: null,
      versionLlave: ref.versionLlave,
      estadoLlave: ref.estadoLlave,
      esVigente: ref.esVigente,
      local: ref.local,
      visitante: ref.visitante,
      bloqueHorarioId: ref.bloqueHorarioId,
      fecha: bloque?.fecha ?? isoFecha(ref.fecha),
      horaInicio,
      horaFin: bloque?.horaFin ?? (horaInicio ? sumarMinutosHora(horaInicio, durPartido * 3) : null),
      cancha: ref.cancha,
      duelos: ordenados.map((d) => mapearDueloDesdePartido(d, horaInicio, durPartido)),
      estadoConflicto: normalizarConflicto(ref.estadoConflicto),
      excepcionMotivo: ref.excepcionMotivo ?? null,
    });
  }

  // Agrupar partidos de ELIMINATORIA (versión específica o vigentes) por serieId real
  const partidosElim = tablero.partidos.filter((p) =>
    p.fase === "ELIMINATORIA" &&
    (params.versionEliminatoria !== undefined
      ? p.versionLlave === params.versionEliminatoria
      : p.esVigente),
  );
  const elimMap = new Map<string, PartidoFase2[]>();
  const serieIdPorPartidoId = new Map<number, string>();
  for (const p of partidosElim) {
    const key = p.serieId ?? `elim-p:${p.id}`;
    serieIdPorPartidoId.set(p.id, key);
    const lista = elimMap.get(key) ?? [];
    lista.push(p);
    elimMap.set(key, lista);
  }

  const contadoresRonda: Record<string, number> = {};
  for (const [serieId, duelosDb] of elimMap.entries()) {
    const ordenados = [...duelosDb].sort(
      (a, b) => (a.ordenEnSerie ?? 1) - (b.ordenEnSerie ?? 1) || a.id - b.id,
    );
    const ref = ordenados[0];
    const rondaKey = ref.ronda ?? "FINAL";
    contadoresRonda[rondaKey] = (contadoresRonda[rondaKey] ?? 0) + 1;
    const pref = ref.ronda === "CUARTOS" ? "QF" : ref.ronda === "SEMIFINAL" ? "SF" : "FINAL";
    const etiquetaLlave = pref === "FINAL" ? "FINAL" : `${pref}${contadoresRonda[rondaKey]}`;
    const bloque = ref.bloqueHorarioId !== null ? bloquesMap.get(ref.bloqueHorarioId) : undefined;
    const horaInicio = bloque?.horaInicio ?? ref.hora;

    out.push({
      id: serieId,
      edicionId,
      categoriaId: catId,
      categoriaNombre: catNombre,
      fase: "ELIMINATORIA",
      grupo: null,
      jornada: ref.jornada,
      ronda: ref.ronda,
      etiquetaLlave,
      siguienteSerieId:
        ref.siguientePartidoId !== null
          ? (serieIdPorPartidoId.get(ref.siguientePartidoId) ?? null)
          : null,
      slotSiguiente: ref.slotSiguiente,
      versionLlave: ref.versionLlave,
      estadoLlave: ref.estadoLlave,
      esVigente: ref.esVigente,
      local: ref.local,
      visitante: ref.visitante,
      bloqueHorarioId: ref.bloqueHorarioId,
      fecha: bloque?.fecha ?? isoFecha(ref.fecha),
      horaInicio,
      horaFin: bloque?.horaFin ?? (horaInicio ? sumarMinutosHora(horaInicio, durPartido * 3) : null),
      cancha: ref.cancha,
      duelos: ordenados.map((d) => mapearDueloDesdePartido(d, horaInicio, durPartido)),
      estadoConflicto: normalizarConflicto(ref.estadoConflicto),
      excepcionMotivo: ref.excepcionMotivo ?? null,
    });
  }

  return out;
}

// ───────────────────── Acciones reales contra PostgreSQL ─────────────────────

export async function ejecutarGenerarGruposBloque(params: {
  edicionId: number;
  configuraciones: ConfigGrupoCategoria[];
  equiposPorCategoria: Record<number, { id: number; nombre: string }[]>;
  usuario: string;
}): Promise<Resultado> {
  const categorias = params.configuraciones
    .filter((c) => c.incluir && c.equiposAprobados >= 2)
    .map((cfg) => {
      const eqs = params.equiposPorCategoria[cfg.categoriaId] ?? [];
      const grupos = repartirEquiposEnGrupos(
        eqs.map((e) => e.id),
        cfg.numGrupos,
      ).map((g) => ({
        grupo: g.letra,
        equipoIds: g.equipoIds,
      }));
      return {
        categoriaId: cfg.categoriaId,
        jornadas: cfg.jornadas,
        grupos,
      };
    });

  return generarBorradorGruposBloqueAction({
    edicionId: params.edicionId,
    categorias,
  });
}

export async function ejecutarRecalcularGruposAfectados(params: {
  edicionId: number;
  categoriaId: number;
  gruposAfectados: GrupoBorrador[];
  jornadas: number;
  motivo?: string;
}): Promise<Resultado> {
  return recalcularGruposAfectadosAction({
    edicionId: params.edicionId,
    categoriaId: params.categoriaId,
    gruposAfectados: params.gruposAfectados.map((g) => ({
      grupo: g.letra,
      equipoIds: g.equipoIds,
    })),
    jornadas: params.jornadas,
    motivo: params.motivo,
  });
}

export async function ejecutarReasignarCruceBorrador(params: {
  partidoId: number;
  lado: "LOCAL" | "VISITANTE";
  equipoId: number;
  jornadaEsperada?: number;
}): Promise<Resultado> {
  return reasignarCruceBorradorMismaJornadaAction(params);
}

export async function ejecutarPublicarGruposBloque(params: {
  edicionId: number;
  categoriaIds?: number[];
  usuario?: string;
  motivo?: string;
}): Promise<Resultado> {
  return publicarGruposBloqueAction({
    edicionId: params.edicionId,
    motivo: params.motivo,
  });
}

export async function ejecutarDescartarGruposBloque(params: {
  edicionId: number;
  categoriaIds?: number[];
  motivo: string;
  usuario?: string;
}): Promise<Resultado> {
  return descartarGruposBloqueAction({
    edicionId: params.edicionId,
    motivo: params.motivo,
  });
}

export async function ejecutarConfigurarHorarios(params: {
  edicionId: number;
  sedeId: number;
  config: ConfigHorariosParada;
  seriesAPlanificar?: SerieTorneo[];
  usuario?: string;
}): Promise<Resultado & { bloques?: BloqueHorarioOverlay[]; asignadas?: number; sinUbicar?: number }> {
  const { edicionId, sedeId, config } = params;
  const bloquesDelDia = generarBloquesDelDia(
    config.horaInicio,
    config.horaFin,
    config.duracionSerieMin,
  );
  const canchas = Array.from({ length: config.numCanchas }, (_, i) => `Cancha ${i + 1}`);
  const bloquesPayload = config.fechasPorJornada.flatMap((fj) =>
    bloquesDelDia.map((bd) => ({
      jornada: fj.jornada,
      fecha: fj.fecha,
      horaInicio: bd.horaInicio,
      horaFin: bd.horaFin,
      partidosPorBloque: config.numCanchas,
      orden: bd.orden,
    })),
  );

  const res = await planificarGrillaAction({
    edicionId,
    sedeId,
    bloques: bloquesPayload,
    canchas,
    duracionPartidoMin: config.duracionPartidoMin,
  });

  if (!res.ok) return res;
  return {
    ...res,
    asignadas: res.seriesAsignadas ?? 0,
    sinUbicar: res.seriesSinAsignar ?? 0,
  };
}

export async function ejecutarAsignarSerie(params: {
  edicionId: number;
  serie: SerieTorneo;
  bloqueHorarioId: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  cancha: string;
  hayConflicto: boolean;
  permitirExcepcion?: boolean;
  motivo?: string;
  usuario?: string;
}): Promise<Resultado> {
  const partidoBase = params.serie.duelos[0];
  if (!partidoBase || partidoBase.id <= 0) {
    return { ok: false, mensaje: "No se encontró el partido base de esta serie." };
  }

  return asignarBloqueYCanchaAction({
    partidoId: partidoBase.id,
    bloqueHorarioId: params.bloqueHorarioId,
    cancha: params.cancha,
    permitirExcepcion: Boolean(params.permitirExcepcion && params.motivo?.trim()),
    permitirConflictoPendiente: params.hayConflicto && !params.permitirExcepcion,
    motivo: params.motivo,
  });
}

export async function ejecutarDesasignarSerie(params: {
  edicionId: number;
  serie: SerieTorneo;
  usuario?: string;
}): Promise<Resultado> {
  const partidoBase = params.serie.duelos[0];
  if (!partidoBase || partidoBase.id <= 0) {
    return { ok: false, mensaje: "No se encontró el partido base de esta serie." };
  }

  return asignarBloqueYCanchaAction({
    partidoId: partidoBase.id,
    bloqueHorarioId: null,
    cancha: null,
  });
}

export async function ejecutarGuardarDuelo(params: {
  edicionId: number;
  serie: SerieTorneo;
  duelo: DueloSerie;
  sets: SetMarcador[];
  wo: boolean;
  ganadorId: number | null;
  jugadoresLocalIds: number[];
  jugadoresVisitanteIds: number[];
  motivo?: string;
  usuario?: string;
}): Promise<Resultado> {
  if (params.duelo.id <= 0) {
    return { ok: false, mensaje: "ID de partido inválido." };
  }

  return guardarMarcador({
    partidoId: params.duelo.id,
    sets: params.wo ? undefined : params.sets,
    wo: params.wo,
    ganadorId: params.ganadorId,
    motivo: params.motivo,
    jugadoresLocalIds: params.jugadoresLocalIds,
    jugadoresVisitanteIds: params.jugadoresVisitanteIds,
  });
}

export async function ejecutarRegistrarJugadorExpress(params: {
  edicionId: number;
  equipoId: number;
  nombre: string;
  cedula: string;
  categoriaDeclaradaId: number | null;
  categoriaDeclaradaNombre: string | null;
  posicion: PosicionJugador;
  alertaChoque?: string | null;
  usuario?: string;
}): Promise<{ ok: true; jugador: JugadorNomina; alertas: string[] } | { ok: false; error: string }> {
  const res = await registrarJugadorExpressAction({
    edicionId: params.edicionId,
    equipoId: params.equipoId,
    nombre: params.nombre,
    cedula: params.cedula,
    posicion: params.posicion,
    categoriaDeclaradaId: params.categoriaDeclaradaId,
  });

  if (!res.ok || !res.jugadorId) {
    return { ok: false, error: res.mensaje ?? "No se pudo registrar al jugador." };
  }

  return {
    ok: true,
    jugador: {
      id: res.jugadorId,
      equipoId: params.equipoId,
      nombre: params.nombre.trim(),
      cedula: params.cedula.trim(),
      categoriaDeclaradaId: params.categoriaDeclaradaId,
      categoriaDeclaradaNombre: params.categoriaDeclaradaNombre,
      posicion: params.posicion,
      estado: "APROBADO",
      altaExpress: true,
    },
    alertas: res.alertas ?? [],
  };
}

export async function ejecutarGenerarEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
  rankingEquipoIds: number[];
  equiposPorGrupo?: { grupo: string; equipoIds: number[] }[];
  llavesPersonalizadas?: { localId: number; visitanteId: number }[];
  usuario?: string;
}): Promise<Resultado> {
  return generarBorradorEliminatoriaAction({
    edicionId: params.edicionId,
    categoriaId: params.categoriaId,
    ronda: params.ronda,
    rankingEquipoIds: params.rankingEquipoIds,
    equiposPorGrupo: params.equiposPorGrupo,
    llavesPersonalizadas: params.llavesPersonalizadas,
    duelosPorSerie: 3,
  });
}

export async function ejecutarPublicarEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  usuario?: string;
  motivo?: string;
}): Promise<Resultado> {
  return publicarEliminatoria({
    edicionId: params.edicionId,
    categoriaId: params.categoriaId,
    motivo: params.motivo,
  });
}

export async function ejecutarDescartarEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  ronda?: RondaEliminatoria;
  motivo: string;
  usuario?: string;
}): Promise<Resultado> {
  if (params.ronda) {
    return archivarBorradorEliminatoriaAction({
      edicionId: params.edicionId,
      categoriaId: params.categoriaId,
      ronda: params.ronda,
      motivo: params.motivo,
    });
  }
  return descartarBorrador({
    edicionId: params.edicionId,
    categoriaId: params.categoriaId,
    fase: "ELIMINATORIA",
    motivo: params.motivo,
  });
}

export async function ejecutarGenerarSiguienteRonda(params: {
  edicionId: number;
  categoriaId: number;
  rondaOrigen: "CUARTOS" | "SEMIFINAL";
  motivo?: string;
}): Promise<Resultado> {
  return generarSiguienteRondaAction(params);
}

export async function ejecutarReabrirLlave(params: {
  edicionId: number;
  categoriaId: number;
  serie: SerieTorneo;
  motivo: string;
  usuario?: string;
}): Promise<Resultado> {
  const partidoBase = params.serie.duelos[0];
  if (!partidoBase || partidoBase.id <= 0) {
    return { ok: false, mensaje: "No se encontró el partido base de esta llave." };
  }
  return reabrirLlaveEliminatoriaAction({
    partidoId: partidoBase.id,
    motivo: params.motivo,
  });
}

export async function ejecutarRestaurarVersion(params: {
  edicionId: number;
  categoriaId: number;
  versionDestino: number;
  motivo: string;
  usuario?: string;
}): Promise<Resultado> {
  return restaurarVersionLlaveAction({
    edicionId: params.edicionId,
    categoriaId: params.categoriaId,
    versionDestino: params.versionDestino,
    motivo: params.motivo,
  });
}
