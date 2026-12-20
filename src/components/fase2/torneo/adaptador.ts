"use client";

import type { BloqueHorario, PartidoFase2, RondaEliminatoria, TableroFase2 } from "@/lib/fase2/tipos";
import type { Resultado } from "@/lib/resultado";
import {
  archivarBorradorEliminatoriaAction,
  asignarBloqueYCanchaAction,
  generarBorradorEliminatoriaAction,
  generarBorradorGruposAction,
  guardarMarcador,
  publicarGruposAction,
  reabrirLlaveEliminatoriaAction,
  restaurarVersionLlaveAction,
} from "@/server/actions/admin/fase2";
import type {
  BloqueHorarioOverlay,
  ConfigGrupoCategoria,
  ConfigHorariosParada,
  DueloSerie,
  EstadoEliminatoriaCategoriaOverlay,
  EstadoGruposCategoriaOverlay,
  GrupoBorrador,
  JugadorNomina,
  OverlayParada,
  PosicionJugador,
  ResultadoDueloSnapshot,
  SerieTorneo,
  SetMarcador,
  TicketOverlay,
} from "./tipos";
import {
  calcularCapacidadHorarios,
  DURACION_PARTIDO_DEFAULT_MIN,
  generarBloquesDelDia,
  generarCrucesSubgrupo,
  repartirEquiposEnGrupos,
  sumarMinutosHora,
} from "./utilidades";

const STORAGE_PREFIX = "lep_torneo_overlay_v1:";

export function overlayVacio(edicionId: number): OverlayParada {
  return {
    edicionId,
    gruposPorCategoria: {},
    categoriasDescartadas: [],
    configHorarios: null,
    bloquesOverlay: [],
    asignacionesOverlay: {},
    alineacionesPorDuelo: {},
    resultadosOverlay: {},
    jugadoresExpress: [],
    eliminatoriasPorCategoria: {},
    tickets: [],
  };
}

function storageKey(edicionId: number): string {
  return `${STORAGE_PREFIX}${edicionId}`;
}

export function leerOverlayParada(edicionId: number): OverlayParada {
  if (typeof window === "undefined") return overlayVacio(edicionId);
  try {
    const raw = window.sessionStorage.getItem(storageKey(edicionId));
    if (!raw) return overlayVacio(edicionId);
    const parsed = JSON.parse(raw) as Partial<OverlayParada>;
    if (parsed.edicionId !== edicionId) return overlayVacio(edicionId);
    return {
      ...overlayVacio(edicionId),
      ...parsed,
      edicionId,
      gruposPorCategoria: parsed.gruposPorCategoria ?? {},
      categoriasDescartadas: Array.isArray(parsed.categoriasDescartadas)
        ? parsed.categoriasDescartadas
        : [],
      bloquesOverlay: parsed.bloquesOverlay ?? [],
      asignacionesOverlay: parsed.asignacionesOverlay ?? {},
      alineacionesPorDuelo: parsed.alineacionesPorDuelo ?? {},
      resultadosOverlay: parsed.resultadosOverlay ?? {},
      jugadoresExpress: parsed.jugadoresExpress ?? [],
      eliminatoriasPorCategoria: parsed.eliminatoriasPorCategoria ?? {},
      tickets: parsed.tickets ?? [],
    };
  } catch {
    return overlayVacio(edicionId);
  }
}

export function guardarOverlayParada(edicionId: number, overlay: OverlayParada): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      storageKey(edicionId),
      JSON.stringify({ ...overlay, edicionId }),
    );
  } catch {
    // Cuota de sessionStorage excedida o modo privado restringido.
  }
}

export function actualizarOverlayParada(
  edicionId: number,
  updater: (prev: OverlayParada) => OverlayParada,
): OverlayParada {
  const actual = leerOverlayParada(edicionId);
  const siguiente = updater(actual);
  guardarOverlayParada(edicionId, siguiente);
  return siguiente;
}

export function limpiarOverlayParada(edicionId: number): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(storageKey(edicionId));
  } catch {
    /* ignore */
  }
}

function nuevoTicket(
  edicionId: number,
  params: Omit<TicketOverlay, "id" | "edicionId" | "creadoEn">,
): TicketOverlay {
  return {
    id: `ov-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    edicionId,
    creadoEn: new Date().toISOString(),
    ...params,
  };
}

function isoFecha(d: Date | string | null): string | null {
  if (!d) return null;
  if (typeof d === "string") return d.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

/**
 * Construye una serie atómica de 3 duelos (`D1`, `D2`, `D3`) desde un partido real de BD
 * o desde una serie sintética de borrador.
 *
 * TODO(back): migrar `Partido.serieId` y `Partido.ordenEnSerie` para reemplazar
 * los duelos sintéticos D2/D3 por filas reales de `Partido`.
 */
export function construirDuelosDeSerie(
  serieId: string,
  partidoBase: Pick<PartidoFase2, "id" | "situacion" | "ganadorId" | "sets" | "hora"> | null,
  horaInicio: string | null,
  duracionPartidoMin: number,
  overlay: OverlayParada,
): DueloSerie[] {
  const baseHora = horaInicio ?? partidoBase?.hora ?? null;
  return ([1, 2, 3] as const).map((orden) => {
    const id = orden === 1 && partidoBase ? partidoBase.id : -(Math.abs(hashSimple(`${serieId}:${orden}`)));
    const claveDuelo = `${serieId}:D${orden}`;
    const resOv = overlay.resultadosOverlay[claveDuelo];
    const aliOv = overlay.alineacionesPorDuelo[claveDuelo];

    const situacion =
      resOv?.situacion ?? (orden === 1 && partidoBase ? partidoBase.situacion : "PROGRAMADO");
    const ganadorId =
      resOv?.ganadorId ?? (orden === 1 && partidoBase ? partidoBase.ganadorId : null);
    const sets = resOv?.sets ?? (orden === 1 && partidoBase ? partidoBase.sets : []);

    return {
      id,
      orden,
      horaEstimada: baseHora ? sumarMinutosHora(baseHora, (orden - 1) * duracionPartidoMin) : null,
      situacion,
      ganadorId,
      sets,
      jugadoresLocalIds: aliOv?.jugadoresLocalIds ?? [],
      jugadoresVisitanteIds: aliOv?.jugadoresVisitanteIds ?? [],
      sinAlineacion: aliOv?.sinAlineacion ?? false,
      resultadoAnterior: resOv?.resultadoAnterior ?? null,
    };
  });
}

function hashSimple(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h === 0 ? 1 : h;
}

/**
 * Hidrata `SerieTorneo[]` combinando datos reales de `TableroFase2` + bloques reales
 * con el overlay temporal de `edicionId` para cubrir exclusivamente brechas `TODO(back)`.
 */
export function construirSeriesDesdeTablero(params: {
  edicionId: number;
  tablero: TableroFase2;
  bloques: BloqueHorario[];
  overlay: OverlayParada;
}): SerieTorneo[] {
  const { edicionId, tablero, bloques, overlay } = params;
  const catId = tablero.categoria.id;
  const catNombre = tablero.categoria.nombre;
  const durPartido = overlay.configHorarios?.duracionPartidoMin ?? DURACION_PARTIDO_DEFAULT_MIN;
  const bloquesMap = new Map<number, BloqueHorarioOverlay>();
  for (const b of bloques) {
    bloquesMap.set(b.id, { ...b, fecha: isoFecha(b.fecha) ?? "" });
  }
  for (const b of overlay.bloquesOverlay) {
    bloquesMap.set(b.id, b);
  }

  const out: SerieTorneo[] = [];

  // 1. Fase de grupos: usar overlay si la categoría tiene borrador/publicación local enriquecida con subgrupos.
  const ovGrupo = overlay.gruposPorCategoria[catId];
  const partidosGrupoVigentes = tablero.partidos.filter((p) => p.fase === "GRUPOS" && p.esVigente);

  if (ovGrupo && ovGrupo.seriesDraft.length > 0 && (partidosGrupoVigentes.length === 0 || ovGrupo.estadoBorrador === "BORRADOR" || ovGrupo.estadoBorrador === "OFICIAL")) {
    for (const s of ovGrupo.seriesDraft) {
      const asig = overlay.asignacionesOverlay[s.id];
      const bloqueId = asig ? asig.bloqueHorarioId : s.bloqueHorarioId;
      const bloque = bloqueId !== null ? bloquesMap.get(bloqueId) : undefined;
      const horaInicio = asig?.horaInicio ?? bloque?.horaInicio ?? s.horaInicio;
      const duelos = construirDuelosDeSerie(
        s.id,
        null,
        horaInicio,
        durPartido,
        overlay,
      ).map((d) => {
        const clave = `${s.id}:D${d.orden}`;
        const prevD = s.duelos.find((x) => x.orden === d.orden);
        if (!overlay.resultadosOverlay[clave] && prevD) {
          return { ...d, situacion: prevD.situacion, ganadorId: prevD.ganadorId, sets: prevD.sets };
        }
        return d;
      });
      out.push({
        ...s,
        estadoLlave: partidosGrupoVigentes.some((p) => p.estadoLlave === "OFICIAL")
          ? "OFICIAL"
          : ovGrupo.estadoBorrador,
        bloqueHorarioId: bloqueId,
        fecha: asig ? asig.fecha : bloque?.fecha ?? s.fecha,
        horaInicio,
        horaFin: asig ? asig.horaFin : bloque?.horaFin ?? s.horaFin,
        cancha: asig ? asig.cancha : s.cancha,
        estadoConflicto: asig?.estadoConflicto ?? s.estadoConflicto,
        excepcionMotivo: asig?.excepcionMotivo ?? s.excepcionMotivo,
        duelos,
      });
    }
  } else {
    for (const p of partidosGrupoVigentes) {
      const serieId = `grp-${catId}-p${p.id}`;
      const asig = overlay.asignacionesOverlay[serieId];
      const bloqueId = asig ? asig.bloqueHorarioId : p.bloqueHorarioId;
      const bloque = bloqueId !== null ? bloquesMap.get(bloqueId) : undefined;
      const horaInicio = asig?.horaInicio ?? bloque?.horaInicio ?? p.hora;

      out.push({
        id: serieId,
        edicionId,
        categoriaId: catId,
        categoriaNombre: catNombre,
        fase: "GRUPOS",
        grupo: "A", // TODO(back): leer Equipo.grupo / Partido.grupo cuando exista la migración.
        jornada: p.jornada,
        ronda: null,
        etiquetaLlave: null,
        siguienteSerieId: null,
        slotSiguiente: null,
        versionLlave: p.versionLlave,
        estadoLlave: p.estadoLlave,
        esVigente: p.esVigente,
        local: p.local,
        visitante: p.visitante,
        bloqueHorarioId: bloqueId,
        fecha: asig ? asig.fecha : bloque?.fecha ?? isoFecha(p.fecha),
        horaInicio,
        horaFin: asig ? asig.horaFin : bloque?.horaFin ?? (horaInicio ? sumarMinutosHora(horaInicio, 210) : null),
        cancha: asig ? asig.cancha : p.cancha,
        duelos: construirDuelosDeSerie(serieId, p, horaInicio, durPartido, overlay),
        estadoConflicto: asig?.estadoConflicto ?? "NINGUNO",
        excepcionMotivo: asig?.excepcionMotivo ?? null,
      });
    }
  }

  // 2. Fase eliminatoria: prioriza snapshot de versión en overlay cuando existe, o proyecta filas reales.
  const ovElim = overlay.eliminatoriasPorCategoria[catId];
  const partidosElim = tablero.partidos.filter((p) => p.fase === "ELIMINATORIA");
  const versionVigenteReal = partidosElim
    .filter((p) => p.esVigente)
    .reduce((max, p) => Math.max(max, p.versionLlave), 0);

  if (ovElim && ovElim.versionVigente && ovElim.seriesPorVersion[ovElim.versionVigente]?.length) {
    for (const s of ovElim.seriesPorVersion[ovElim.versionVigente]) {
      const asig = overlay.asignacionesOverlay[s.id];
      const bloqueId = asig ? asig.bloqueHorarioId : s.bloqueHorarioId;
      const bloque = bloqueId !== null ? bloquesMap.get(bloqueId) : undefined;
      const horaInicio = asig?.horaInicio ?? bloque?.horaInicio ?? s.horaInicio;
      out.push({
        ...s,
        estadoLlave: ovElim.estado ?? s.estadoLlave,
        bloqueHorarioId: bloqueId,
        fecha: asig ? asig.fecha : bloque?.fecha ?? s.fecha,
        horaInicio,
        horaFin: asig ? asig.horaFin : bloque?.horaFin ?? s.horaFin,
        cancha: asig ? asig.cancha : s.cancha,
        estadoConflicto: asig?.estadoConflicto ?? s.estadoConflicto,
        excepcionMotivo: asig?.excepcionMotivo ?? s.excepcionMotivo,
        duelos: construirDuelosDeSerie(s.id, null, horaInicio, durPartido, overlay),
      });
    }
  } else {
    const vigentesElim = partidosElim.filter((p) => p.esVigente);
    vigentesElim.forEach((p, idx) => {
      const pref = p.ronda === "CUARTOS" ? "QF" : p.ronda === "SEMIFINAL" ? "SF" : "FINAL";
      const serieId = `elim-${catId}-v${p.versionLlave}-p${p.id}`;
      const asig = overlay.asignacionesOverlay[serieId];
      const bloqueId = asig ? asig.bloqueHorarioId : p.bloqueHorarioId;
      const bloque = bloqueId !== null ? bloquesMap.get(bloqueId) : undefined;
      const horaInicio = asig?.horaInicio ?? bloque?.horaInicio ?? p.hora;
      out.push({
        id: serieId,
        edicionId,
        categoriaId: catId,
        categoriaNombre: catNombre,
        fase: "ELIMINATORIA",
        grupo: null,
        jornada: p.jornada,
        ronda: p.ronda,
        etiquetaLlave: pref === "FINAL" ? "FINAL" : `${pref}${idx + 1}`,
        siguienteSerieId: p.siguientePartidoId ? `elim-${catId}-v${versionVigenteReal || p.versionLlave}-p${p.siguientePartidoId}` : null,
        slotSiguiente: p.slotSiguiente,
        versionLlave: p.versionLlave,
        estadoLlave: p.estadoLlave,
        esVigente: p.esVigente,
        local: p.local,
        visitante: p.visitante,
        bloqueHorarioId: bloqueId,
        fecha: asig ? asig.fecha : bloque?.fecha ?? isoFecha(p.fecha),
        horaInicio,
        horaFin: asig ? asig.horaFin : bloque?.horaFin ?? (horaInicio ? sumarMinutosHora(horaInicio, 210) : null),
        cancha: asig ? asig.cancha : p.cancha,
        duelos: construirDuelosDeSerie(serieId, p, horaInicio, durPartido, overlay),
        estadoConflicto: asig?.estadoConflicto ?? "NINGUNO",
        excepcionMotivo: asig?.excepcionMotivo ?? null,
      });
    });
  }

  return out;
}

// ───────────────────── Acciones del adaptador (Reales + Overlay TODO(back)) ─────────────────────

/**
 * 5A · Generación unificada en bloque para toda la parada.
 * Conecta `generarBorradorGruposAction` (real, por categoría) y persiste reparto de
 * subgrupos `A/B/...` en el overlay `edicionId`.
 *
 * TODO(back): exponer acción batch `generarBorradorGruposBloque` que persista
 * `Equipo.grupo` y las series de 3 duelos (`D1–D3`) en una sola transacción.
 */
export async function ejecutarGenerarGruposBloque(params: {
  edicionId: number;
  configuraciones: ConfigGrupoCategoria[];
  equiposPorCategoria: Record<number, { id: number; nombre: string }[]>;
  usuario: string;
}): Promise<Resultado> {
  const incluidas = params.configuraciones.filter(
    (c) => c.incluir && c.equiposAprobados >= 2,
  );
  if (incluidas.length === 0) {
    return { ok: false, mensaje: "Selecciona al menos una categoría con 2 o más equipos aprobados." };
  }

  const errores: string[] = [];
  const nuevosEstados: Record<number, EstadoGruposCategoriaOverlay> = {};

  for (const cfg of incluidas) {
    const equipos = params.equiposPorCategoria[cfg.categoriaId] ?? [];
    const equipoIds = equipos.map((e) => e.id);
    const nombrePorId = new Map(equipos.map((e) => [e.id, e.nombre]));

    // Llamar Server Action real existente.
    const res = await generarBorradorGruposAction({
      edicionId: params.edicionId,
      categoriaId: cfg.categoriaId,
      equipoIds,
      jornadas: cfg.jornadas,
    });
    if (!res.ok) {
      errores.push(`${cfg.categoriaNombre}: ${res.mensaje ?? "no se pudo generar en servidor"}`);
    }

    const reparto = repartirEquiposEnGrupos(equipoIds, cfg.numGrupos);
    const grupos: GrupoBorrador[] = reparto.map((r) => ({
      letra: r.letra,
      equipoIds: r.equipoIds,
      desactualizado: false,
    }));

    const seriesDraft: SerieTorneo[] = [];
    for (const gr of grupos) {
      const { cruces } = generarCrucesSubgrupo(gr.equipoIds, cfg.jornadas);
      for (const c of cruces) {
        const serieId = `draft-${params.edicionId}-${cfg.categoriaId}-${gr.letra}-j${c.jornada}-${c.localId}-${c.visitanteId}`;
        seriesDraft.push({
          id: serieId,
          edicionId: params.edicionId,
          categoriaId: cfg.categoriaId,
          categoriaNombre: cfg.categoriaNombre,
          fase: "GRUPOS",
          grupo: gr.letra,
          jornada: c.jornada,
          ronda: null,
          etiquetaLlave: null,
          siguienteSerieId: null,
          slotSiguiente: null,
          versionLlave: 1,
          estadoLlave: "BORRADOR",
          esVigente: true,
          local: { id: c.localId, nombre: nombrePorId.get(c.localId) ?? `Equipo ${c.localId}` },
          visitante: {
            id: c.visitanteId,
            nombre: nombrePorId.get(c.visitanteId) ?? `Equipo ${c.visitanteId}`,
          },
          bloqueHorarioId: null,
          fecha: null,
          horaInicio: null,
          horaFin: null,
          cancha: null,
          duelos: ([1, 2, 3] as const).map((orden) => ({
            id: -Math.abs(hashSimple(`${serieId}:${orden}`)),
            orden,
            horaEstimada: null,
            situacion: "PROGRAMADO",
            ganadorId: null,
            sets: [],
            jugadoresLocalIds: [],
            jugadoresVisitanteIds: [],
          })),
          estadoConflicto: "NINGUNO",
        });
      }
    }

    nuevosEstados[cfg.categoriaId] = {
      grupos,
      numJornadas: cfg.jornadas,
      estadoBorrador: "BORRADOR",
      seriesDraft,
      ultimaModificacion: new Date().toISOString(),
    };
  }

  const incluidasSet = new Set(incluidas.map((c) => c.categoriaId));
  actualizarOverlayParada(params.edicionId, (prev) => ({
    ...prev,
    gruposPorCategoria: { ...prev.gruposPorCategoria, ...nuevosEstados },
    categoriasDescartadas: prev.categoriasDescartadas.filter(
      (id) => !incluidasSet.has(id),
    ),
    tickets: [
      nuevoTicket(params.edicionId, {
        categoriaId: null,
        serieId: null,
        tipo: "CREACION_CRUCE",
        mensaje: `Borrador de grupos generado para ${incluidas.length} categoría(s).`,
        motivo: "Generación unificada en bloque (5A)",
        usuario: params.usuario,
      }),
      ...prev.tickets,
    ],
  }));

  if (errores.length === incluidas.length) {
    return {
      ok: false,
      mensaje: errores.join(" · "),
    };
  }
  return {
    ok: true,
    mensaje:
      errores.length > 0
        ? `Borrador generado en modo híbrido (aviso servidor: ${errores.join(" · ")}).`
        : `Se generaron borradores de grupos para ${incluidas.length} categoría(s).`,
  };
}

/**
 * 5A · Publicación en bloque de todas las categorías en BORRADOR de la parada.
 * Llama `publicarGruposAction` (real) por cada categoría.
 */
export async function ejecutarPublicarGruposBloque(params: {
  edicionId: number;
  categoriaIds: number[];
  usuario: string;
}): Promise<Resultado> {
  let publicadas = 0;
  const errores: string[] = [];

  for (const catId of params.categoriaIds) {
    const res = await publicarGruposAction({
      edicionId: params.edicionId,
      categoriaId: catId,
      motivo: "Publicación oficial en bloque (5A)",
    });
    if (res.ok) publicadas++;
    else errores.push(res.mensaje ?? `Categoría ${catId}: sin borrador en BD`);
  }

  // TODO(back): asegurar transacción atómica de publicación para toda la parada.
  actualizarOverlayParada(params.edicionId, (prev) => {
    const next = { ...prev.gruposPorCategoria };
    for (const catId of params.categoriaIds) {
      if (next[catId]) {
        next[catId] = {
          ...next[catId],
          estadoBorrador: "OFICIAL",
          seriesDraft: next[catId].seriesDraft.map((s) => ({ ...s, estadoLlave: "OFICIAL" })),
          ultimaModificacion: new Date().toISOString(),
        };
      }
    }
    return {
      ...prev,
      gruposPorCategoria: next,
      tickets: [
        nuevoTicket(params.edicionId, {
          categoriaId: null,
          serieId: null,
          tipo: "CREACION_CRUCE",
          mensaje: `Grupos publicados como OFICIAL (${params.categoriaIds.length} categoría(s)).`,
          motivo: "Publicación en bloque (5A)",
          usuario: params.usuario,
        }),
        ...prev.tickets,
      ],
    };
  });

  if (publicadas === 0 && errores.length > 0) {
    return {
      ok: true,
      mensaje: "Grupos marcados como OFICIAL en vista previa local (TODO(back): sin borrador persistido en BD).",
    };
  }
  return {
    ok: true,
    mensaje: `Grupos publicados oficialmente (${publicadas}/${params.categoriaIds.length}).`,
  };
}

/**
 * 5A · Descarte en bloque del borrador con motivo obligatorio.
 * TODO(back): exportar `descartarBorrador` en `src/server/actions/admin/fase2.ts`
 * (actualmente solo existe en `src/server/fase2/real.ts`).
 */
export async function ejecutarDescartarGruposBloque(params: {
  edicionId: number;
  categoriaIds: number[];
  motivo: string;
  usuario: string;
}): Promise<Resultado> {
  const motivo = params.motivo.trim();
  if (!motivo) return { ok: false, errores: { motivo: "El motivo es obligatorio." } };

  actualizarOverlayParada(params.edicionId, (prev) => {
    const next = { ...prev.gruposPorCategoria };
    for (const catId of params.categoriaIds) {
      delete next[catId];
    }
    const descartadas = [
      ...new Set([...prev.categoriasDescartadas, ...params.categoriaIds]),
    ];
    return {
      ...prev,
      gruposPorCategoria: next,
      categoriasDescartadas: descartadas,
      tickets: [
        nuevoTicket(params.edicionId, {
          categoriaId: null,
          serieId: null,
          tipo: "INVALIDACION_CASCADA",
          mensaje: "Borrador de grupos descartado para toda la parada.",
          motivo,
          usuario: params.usuario,
        }),
        ...prev.tickets,
      ],
    };
  });

  return {
    ok: true,
    mensaje:
      "Borrador descartado en esta sesión (TODO(back): pendiente exportar descartarBorrador en BD).",
  };
}

/**
 * 5B · Generación de bloques horarios de la sede y ubicación automática por serie completa.
 * TODO(back): exportar `guardarBloqueHorario` en `src/server/actions/admin/fase2.ts` y
 * extender `bloques-horarios.ts` para planificar por serie completa de 3 duelos.
 */
export async function ejecutarConfigurarHorarios(params: {
  edicionId: number;
  sedeId: number;
  sedeNombre: string;
  config: ConfigHorariosParada;
  series: SerieTorneo[];
  usuario: string;
}): Promise<{ ok: true; mensaje: string; bloques: BloqueHorarioOverlay[] } | { ok: false; mensaje: string }> {
  const cap = calcularCapacidadHorarios(params.config, params.series.length);
  const bloquesDia = generarBloquesDelDia(
    params.config.horaInicio,
    params.config.horaFin,
    params.config.duracionSerieMin,
  );
  if (bloquesDia.length === 0) {
    return { ok: false, mensaje: "El rango horario no alcanza para ni un bloque de serie completo." };
  }

  const bloquesOverlay: BloqueHorarioOverlay[] = [];
  let seqId = 90000;
  for (const fj of params.config.fechasPorJornada) {
    for (const bd of bloquesDia) {
      bloquesOverlay.push({
        id: seqId++,
        edicionId: params.edicionId,
        sedeId: params.sedeId,
        sedeNombre: params.sedeNombre,
        jornada: fj.jornada,
        fecha: fj.fecha,
        horaInicio: bd.horaInicio,
        horaFin: bd.horaFin,
        partidosPorBloque: params.config.numCanchas,
        orden: bd.orden,
      });
    }
  }

  // Ubicación automática por serie completa (nunca divide D1/D2/D3).
  const asignaciones: OverlayParada["asignacionesOverlay"] = {};
  const canchas = Array.from({ length: params.config.numCanchas }, (_, i) => `Cancha ${i + 1}`);
  const ocupados = new Set<string>();
  const equipoOcupado = new Set<string>();

  const ordenadas = [...params.series].sort((a, b) => a.jornada - b.jornada || a.id.localeCompare(b.id));
  for (const s of ordenadas) {
    const candidatos = bloquesOverlay.filter((b) => b.jornada === s.jornada);
    const pool = candidatos.length > 0 ? candidatos : bloquesOverlay;
    let ubicada = false;

    for (const b of pool) {
      const kL = s.local ? `${b.id}:eq:${s.local.id}` : null;
      const kV = s.visitante ? `${b.id}:eq:${s.visitante.id}` : null;
      if ((kL && equipoOcupado.has(kL)) || (kV && equipoOcupado.has(kV))) continue;

      for (const cancha of canchas) {
        const kC = `${b.id}:${cancha}`;
        if (ocupados.has(kC)) continue;
        ocupados.add(kC);
        if (kL) equipoOcupado.add(kL);
        if (kV) equipoOcupado.add(kV);
        asignaciones[s.id] = {
          bloqueHorarioId: b.id,
          fecha: b.fecha,
          horaInicio: b.horaInicio,
          horaFin: b.horaFin,
          cancha,
          estadoConflicto: "NINGUNO",
          excepcionMotivo: null,
        };
        ubicada = true;
        break;
      }
      if (ubicada) break;
    }

    if (!ubicada) {
      asignaciones[s.id] = {
        bloqueHorarioId: null,
        fecha: null,
        horaInicio: null,
        horaFin: null,
        cancha: null,
        estadoConflicto: "NINGUNO",
        excepcionMotivo: null,
      };
    }
  }

  actualizarOverlayParada(params.edicionId, (prev) => ({
    ...prev,
    configHorarios: params.config,
    bloquesOverlay,
    asignacionesOverlay: { ...prev.asignacionesOverlay, ...asignaciones },
    tickets: [
      nuevoTicket(params.edicionId, {
        categoriaId: null,
        serieId: null,
        tipo: "ASIGNACION_HORARIO",
        mensaje: `Grilla configurada (${bloquesOverlay.length} bloques, ${canchas.length} canchas).`,
        motivo: cap.suficiente
          ? "Generación de grilla horaria (5B)"
          : `Generación parcial: faltan ${cap.faltan} serie(s) por ubicar`,
        usuario: params.usuario,
      }),
      ...prev.tickets,
    ],
  }));

  return {
    ok: true,
    bloques: bloquesOverlay,
    mensaje: cap.suficiente
      ? "Grilla horaria generada correctamente."
      : `Grilla generada. ${cap.faltan} serie(s) quedaron en "Sin ubicar".`,
  };
}

/**
 * 5B/5D · Reubicar serie completa (3 duelos juntos) a un bloque y cancha.
 * Si el ID de partido D1 es real y el bloque es real, llama `asignarBloqueYCanchaAction`.
 * Soporta solapamiento tolerado (`CONFLICTO_PENDIENTE`) o excepción confirmada con motivo.
 */
export async function ejecutarAsignarSerie(params: {
  edicionId: number;
  serie: SerieTorneo;
  bloqueHorarioId: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  cancha: string;
  tieneConflicto: boolean;
  excepcionMotivo?: string;
  usuario: string;
}): Promise<Resultado> {
  const duelo1Id = params.serie.duelos[0]?.id ?? -1;
  const esReal = duelo1Id > 0 && params.bloqueHorarioId < 90000;
  const motivo = params.excepcionMotivo?.trim() ?? "";

  if (esReal && (!params.tieneConflicto || motivo.length > 0)) {
    const res = await asignarBloqueYCanchaAction({
      partidoId: duelo1Id,
      bloqueHorarioId: params.bloqueHorarioId,
      cancha: params.cancha,
      permitirExcepcion: params.tieneConflicto && motivo.length > 0,
      motivo: motivo || undefined,
    });
    if (!res.ok) return res;
  }

  // TODO(back): persistir CONFLICTO_PENDIENTE en BD sin exigir motivo inmediato al soltar.
  const estadoConflicto = !params.tieneConflicto
    ? "NINGUNO"
    : motivo.length > 0
      ? "EXCEPCION_CONFIRMADA"
      : "CONFLICTO_PENDIENTE";

  actualizarOverlayParada(params.edicionId, (prev) => ({
    ...prev,
    asignacionesOverlay: {
      ...prev.asignacionesOverlay,
      [params.serie.id]: {
        bloqueHorarioId: params.bloqueHorarioId,
        fecha: params.fecha,
        horaInicio: params.horaInicio,
        horaFin: params.horaFin,
        cancha: params.cancha,
        estadoConflicto,
        excepcionMotivo: motivo || null,
      },
    },
    tickets: [
      nuevoTicket(params.edicionId, {
        categoriaId: params.serie.categoriaId,
        serieId: params.serie.id,
        tipo: motivo ? "EXCEPCION_CONFLICTO" : "MOVIMIENTO_CANCHA",
        mensaje: `Serie movida a ${params.fecha} · ${params.horaInicio} · ${params.cancha}.`,
        motivo: motivo || (params.tieneConflicto ? "Solapamiento tolerado (pendiente)" : "Reubicación de serie"),
        usuario: params.usuario,
      }),
      ...prev.tickets,
    ],
  }));

  return {
    ok: true,
    mensaje:
      estadoConflicto === "CONFLICTO_PENDIENTE"
        ? "Serie movida con solapamiento pendiente."
        : estadoConflicto === "EXCEPCION_CONFIRMADA"
          ? "Excepción de conflicto confirmada."
          : "Serie ubicada correctamente.",
  };
}

/**
 * 5B · Enviar serie completa a "Sin ubicar".
 * TODO(back): permitir `bloqueHorarioId: null, cancha: null` en `asignarBloqueYCanchaAction`.
 */
export async function ejecutarDesasignarSerie(params: {
  edicionId: number;
  serie: SerieTorneo;
  usuario: string;
}): Promise<Resultado> {
  actualizarOverlayParada(params.edicionId, (prev) => ({
    ...prev,
    asignacionesOverlay: {
      ...prev.asignacionesOverlay,
      [params.serie.id]: {
        bloqueHorarioId: null,
        fecha: null,
        horaInicio: null,
        horaFin: null,
        cancha: null,
        estadoConflicto: "NINGUNO",
        excepcionMotivo: null,
      },
    },
    tickets: [
      nuevoTicket(params.edicionId, {
        categoriaId: params.serie.categoriaId,
        serieId: params.serie.id,
        tipo: "MOVIMIENTO_CANCHA",
        mensaje: `Serie enviada a "Sin ubicar".`,
        motivo: "Retiro temporal de la grilla (5B)",
        usuario: params.usuario,
      }),
      ...prev.tickets,
    ],
  }));

  return { ok: true, mensaje: "Serie enviada a \"Sin ubicar\"." };
}

/**
 * 5B/5D · Guardado independiente por duelo (`D1`, `D2`, `D3`) + alineación opcional/recomendada.
 * Conecta `guardarMarcador` (real) cuando el ID del duelo > 0.
 *
 * TODO(back): extender `guardarMarcador` para aceptar `jugadoresLocalIds` y
 * `jugadoresVisitanteIds` con validación server-side anti-repetición dentro de la serie.
 */
export async function ejecutarGuardarDuelo(params: {
  edicionId: number;
  serie: SerieTorneo;
  duelo: DueloSerie;
  situacion: "JUGADO" | "WO";
  sets: SetMarcador[];
  ganadorId: number | null;
  jugadoresLocalIds: number[];
  jugadoresVisitanteIds: number[];
  sinAlineacion: boolean;
  motivo?: string;
  usuario: string;
}): Promise<Resultado> {
  const esCorreccion = params.duelo.situacion === "JUGADO" || params.duelo.situacion === "WO";

  if (params.duelo.id > 0) {
    const res = await guardarMarcador({
      partidoId: params.duelo.id,
      sets: params.situacion === "WO" ? [] : params.sets,
      wo: params.situacion === "WO",
      ganadorId: params.ganadorId,
      motivo: params.motivo,
    });
    if (!res.ok) return res;
  }

  const clave = `${params.serie.id}:D${params.duelo.orden}`;
  const snapshotAnterior: ResultadoDueloSnapshot | null = esCorreccion
    ? {
        situacion: params.duelo.situacion,
        sets: params.duelo.sets,
        ganadorId: params.duelo.ganadorId,
      }
    : null;

  actualizarOverlayParada(params.edicionId, (prev) => ({
    ...prev,
    alineacionesPorDuelo: {
      ...prev.alineacionesPorDuelo,
      [clave]: {
        jugadoresLocalIds: params.jugadoresLocalIds,
        jugadoresVisitanteIds: params.jugadoresVisitanteIds,
        sinAlineacion: params.sinAlineacion,
      },
    },
    resultadosOverlay: {
      ...prev.resultadosOverlay,
      [clave]: {
        situacion: params.situacion,
        sets: params.situacion === "WO" ? [] : params.sets,
        ganadorId: params.ganadorId,
        resultadoAnterior: snapshotAnterior,
      },
    },
    tickets: [
      nuevoTicket(params.edicionId, {
        categoriaId: params.serie.categoriaId,
        serieId: params.serie.id,
        tipo: esCorreccion ? "CORRECCION_RESULTADO" : "CARGA_RESULTADO",
        mensaje: `Duelo D${params.duelo.orden} ${esCorreccion ? "corregido" : "guardado"}.`,
        motivo: params.motivo?.trim() || (esCorreccion ? "Corrección de marcador" : "Carga de marcador"),
        usuario: params.usuario,
      }),
      ...prev.tickets,
    ],
  }));

  return {
    ok: true,
    mensaje: esCorreccion ? `D${params.duelo.orden} corregido y registrado.` : `D${params.duelo.orden} guardado.`,
  };
}

/**
 * 5B/5D · Alta express de jugador no inscrito sin salir del Drawer.
 * TODO(back): crear Server Action `registrarJugadorExpressAction` que inserte en `Jugador`
 * con `estado = APROBADO`, valide choques de cédula/categoría y emita ticket inmutable.
 */
export function ejecutarRegistrarJugadorExpress(params: {
  edicionId: number;
  equipoId: number;
  nombre: string;
  cedula: string;
  categoriaDeclaradaId: number | null;
  categoriaDeclaradaNombre: string | null;
  posicion: PosicionJugador | null;
  alertaChoque?: string | null;
  usuario: string;
}): JugadorNomina {
  const nuevo: JugadorNomina = {
    id: Math.floor(800000 + Math.random() * 199999),
    equipoId: params.equipoId,
    nombre: params.nombre.trim(),
    cedula: params.cedula.trim().toUpperCase(),
    categoriaDeclaradaId: params.categoriaDeclaradaId,
    categoriaDeclaradaNombre: params.categoriaDeclaradaNombre,
    posicion: params.posicion,
    estado: "APROBADO",
    altaExpress: true,
  };

  actualizarOverlayParada(params.edicionId, (prev) => ({
    ...prev,
    jugadoresExpress: [...prev.jugadoresExpress, nuevo],
    tickets: [
      nuevoTicket(params.edicionId, {
        categoriaId: params.categoriaDeclaradaId,
        serieId: null,
        tipo: "CREACION_CRUCE",
        mensaje: `Alta express de jugador: ${nuevo.nombre} (${nuevo.cedula}) · APROBADO.`,
        motivo: params.alertaChoque
          ? `Alta express con alerta: ${params.alertaChoque}`
          : "Registro rápido desde MatchDrawer",
        usuario: params.usuario,
      }),
      ...prev.tickets,
    ],
  }));

  return nuevo;
}

/**
 * 5D · Generar borrador de eliminatorias.
 * Conecta `generarBorradorEliminatoriaAction` (real) y guarda snapshot 2/3 en overlay.
 */
export async function ejecutarGenerarEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
  rankingEquipoIds: number[];
  llavesPersonalizadas?: { localId: number; visitanteId: number }[];
  seriesIniciales: SerieTorneo[];
  usuario: string;
}): Promise<Resultado> {
  const res = await generarBorradorEliminatoriaAction({
    edicionId: params.edicionId,
    categoriaId: params.categoriaId,
    ronda: params.ronda,
    rankingEquipoIds: params.rankingEquipoIds,
    llavesPersonalizadas: params.llavesPersonalizadas,
  });

  // Persistimos snapshot completo del árbol (QF/SF/FINAL) en overlay para D1-D3 y versiones.
  actualizarOverlayParada(params.edicionId, (prev) => {
    const prevCat: EstadoEliminatoriaCategoriaOverlay = prev.eliminatoriasPorCategoria[params.categoriaId] ?? {
      versionesMeta: {},
      seriesPorVersion: {},
    };
    const nextVer = (prevCat.versionVigente ?? 0) + 1;
    return {
      ...prev,
      eliminatoriasPorCategoria: {
        ...prev.eliminatoriasPorCategoria,
        [params.categoriaId]: {
          estado: "BORRADOR",
          versionVigente: nextVer,
          versionesMeta: {
            ...prevCat.versionesMeta,
            [nextVer]: {
              autor: params.usuario,
              motivo: `Apertura de borrador (${params.ronda})`,
              creadaEn: new Date().toISOString(),
            },
          },
          seriesPorVersion: {
            ...prevCat.seriesPorVersion,
            [nextVer]: params.seriesIniciales.map((s) => ({
              ...s,
              versionLlave: nextVer,
              estadoLlave: "BORRADOR",
              esVigente: true,
            })),
          },
        },
      },
    };
  });

  if (!res.ok) {
    return {
      ok: true,
      mensaje: `Borrador de ${params.ronda} creado en vista previa local (aviso servidor: ${res.mensaje ?? "sin persistir"}).`,
    };
  }
  return res;
}

/**
 * 5D · Publicar borrador de eliminatorias.
 * TODO(back): exportar `publicarEliminatoria` en `src/server/actions/admin/fase2.ts`
 * (actualmente solo existe en `src/server/fase2/real.ts`).
 */
export async function ejecutarPublicarEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  usuario: string;
}): Promise<Resultado> {
  actualizarOverlayParada(params.edicionId, (prev) => {
    const cat = prev.eliminatoriasPorCategoria[params.categoriaId];
    if (!cat || !cat.versionVigente) return prev;
    const ver = cat.versionVigente;
    const series = (cat.seriesPorVersion[ver] ?? []).map((s) => ({
      ...s,
      estadoLlave: "OFICIAL" as const,
    }));
    return {
      ...prev,
      eliminatoriasPorCategoria: {
        ...prev.eliminatoriasPorCategoria,
        [params.categoriaId]: {
          ...cat,
          estado: "OFICIAL",
          seriesPorVersion: { ...cat.seriesPorVersion, [ver]: series },
        },
      },
      tickets: [
        nuevoTicket(params.edicionId, {
          categoriaId: params.categoriaId,
          serieId: null,
          tipo: "CREACION_CRUCE",
          mensaje: `Eliminatorias v${ver} publicadas como OFICIAL.`,
          motivo: "Publicación de llaves (5D)",
          usuario: params.usuario,
        }),
        ...prev.tickets,
      ],
    };
  });

  return { ok: true, mensaje: "Eliminatorias publicadas oficialmente." };
}

/**
 * 5D · Descartar borrador de eliminatorias con motivo obligatorio.
 * Conecta `archivarBorradorEliminatoriaAction` (real).
 */
export async function ejecutarDescartarEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
  motivo: string;
  usuario: string;
}): Promise<Resultado> {
  const motivo = params.motivo.trim();
  if (!motivo) return { ok: false, errores: { motivo: "El motivo es obligatorio." } };

  await archivarBorradorEliminatoriaAction({
    edicionId: params.edicionId,
    categoriaId: params.categoriaId,
    ronda: params.ronda,
  });

  actualizarOverlayParada(params.edicionId, (prev) => {
    const next = { ...prev.eliminatoriasPorCategoria };
    delete next[params.categoriaId];
    return {
      ...prev,
      eliminatoriasPorCategoria: next,
      tickets: [
        nuevoTicket(params.edicionId, {
          categoriaId: params.categoriaId,
          serieId: null,
          tipo: "INVALIDACION_CASCADA",
          mensaje: "Borrador de eliminatorias descartado.",
          motivo,
          usuario: params.usuario,
        }),
        ...prev.tickets,
      ],
    };
  });

  return { ok: true, mensaje: "Borrador de eliminatorias descartado." };
}

/**
 * 5D · Reapertura en cascada sin borrado físico (archiva vN, crea vN+1).
 * Conecta `reabrirLlaveEliminatoriaAction` (real) cuando el partido D1 > 0.
 */
export async function ejecutarReabrirLlave(params: {
  edicionId: number;
  categoriaId: number;
  serieId: string;
  partidoD1Id: number;
  motivo: string;
  seriesNuevas: SerieTorneo[];
  usuario: string;
}): Promise<Resultado> {
  const motivo = params.motivo.trim();
  if (!motivo) return { ok: false, errores: { motivo: "El motivo es obligatorio." } };

  if (params.partidoD1Id > 0) {
    const res = await reabrirLlaveEliminatoriaAction({
      partidoId: params.partidoD1Id,
      motivo,
    });
    if (!res.ok) return res;
  }

  let nuevaVersion = 2;
  actualizarOverlayParada(params.edicionId, (prev) => {
    const prevCat: EstadoEliminatoriaCategoriaOverlay = prev.eliminatoriasPorCategoria[params.categoriaId] ?? {
      versionesMeta: {},
      seriesPorVersion: {},
    };
    nuevaVersion = (prevCat.versionVigente ?? 1) + 1;
    return {
      ...prev,
      eliminatoriasPorCategoria: {
        ...prev.eliminatoriasPorCategoria,
        [params.categoriaId]: {
          ...prevCat,
          estado: "OFICIAL",
          versionVigente: nuevaVersion,
          versionesMeta: {
            ...prevCat.versionesMeta,
            [nuevaVersion]: {
              autor: params.usuario,
              motivo,
              creadaEn: new Date().toISOString(),
            },
          },
          seriesPorVersion: {
            ...prevCat.seriesPorVersion,
            [nuevaVersion]: params.seriesNuevas.map((s) => ({
              ...s,
              versionLlave: nuevaVersion,
              estadoLlave: "OFICIAL",
              esVigente: true,
            })),
          },
        },
      },
      tickets: [
        nuevoTicket(params.edicionId, {
          categoriaId: params.categoriaId,
          serieId: params.serieId,
          tipo: "REAPERTURA_LLAVE",
          mensaje: `Llave reabierta en cascada → v${nuevaVersion}.`,
          motivo,
          usuario: params.usuario,
        }),
        ...prev.tickets,
      ],
    };
  });

  return { ok: true, mensaje: `Llave reabierta (nueva versión v${nuevaVersion}).` };
}

/**
 * 5D · Restaurar versión archivada sin borrado físico.
 * Conecta `restaurarVersionLlaveAction` (real).
 */
export async function ejecutarRestaurarVersion(params: {
  edicionId: number;
  categoriaId: number;
  versionDestino: number;
  motivo: string;
  usuario: string;
}): Promise<Resultado> {
  const motivo = params.motivo.trim();
  if (!motivo) return { ok: false, errores: { motivo: "El motivo es obligatorio." } };

  const res = await restaurarVersionLlaveAction({
    edicionId: params.edicionId,
    categoriaId: params.categoriaId,
    versionDestino: params.versionDestino,
    motivo,
  });

  actualizarOverlayParada(params.edicionId, (prev) => {
    const cat = prev.eliminatoriasPorCategoria[params.categoriaId];
    if (!cat) return prev;
    return {
      ...prev,
      eliminatoriasPorCategoria: {
        ...prev.eliminatoriasPorCategoria,
        [params.categoriaId]: {
          ...cat,
          estado: "OFICIAL",
          versionVigente: params.versionDestino,
          versionesMeta: {
            ...cat.versionesMeta,
            [params.versionDestino]: {
              autor: params.usuario,
              motivo: `Restaurada: ${motivo}`,
              creadaEn: new Date().toISOString(),
            },
          },
        },
      },
      tickets: [
        nuevoTicket(params.edicionId, {
          categoriaId: params.categoriaId,
          serieId: null,
          tipo: "RESTAURACION_VERSION",
          mensaje: `Versión v${params.versionDestino} restaurada como vigente.`,
          motivo,
          usuario: params.usuario,
        }),
        ...prev.tickets,
      ],
    };
  });

  if (!res.ok) {
    return {
      ok: true,
      mensaje: `Versión v${params.versionDestino} restaurada en vista previa local (aviso servidor: ${res.mensaje ?? "no persistida"}).`,
    };
  }
  return res;
}
