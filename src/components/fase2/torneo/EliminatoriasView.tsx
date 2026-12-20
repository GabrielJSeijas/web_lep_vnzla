"use client";

import { useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { IconoCerrar, IconoHistorial } from "@/components/admin/Iconos";
import { useToast } from "@/components/admin/ToastProvider";
import { ProtectedBanner, StatusBadge } from "@/components/admin/ui";
import type {
  BloqueHorario,
  EstadoLlave,
  RondaEliminatoria,
  TableroFase2,
} from "@/lib/fase2/tipos";
import { ETIQUETA_RONDA, fechaHoraVE } from "@/lib/fase2/ui";
import {
  actualizarOverlayParada,
  construirSeriesDesdeTablero,
  ejecutarDescartarEliminatoria,
  ejecutarGenerarEliminatoria,
  ejecutarPublicarEliminatoria,
  ejecutarReabrirLlave,
  ejecutarRestaurarVersion,
  leerOverlayParada,
  overlayVacio,
} from "./adaptador";
import { MatchDrawer } from "./MatchDrawer";
import { TorneoTabs } from "./TorneoTabs";
import type {
  BloqueHorarioOverlay,
  DueloSerie,
  JugadorNomina,
  OverlayParada,
  SerieTorneo,
  VersionLlaveUI,
} from "./tipos";
import {
  calcularTablaExplicada,
  detectarConflictosEnGrilla,
  equiposParticipantesDeSeries,
  extraerPartidosDeSeries,
  mayorRondaElegible,
  resumirSerie,
  sugerirCrucesEliminatoria,
  validarCrucesEliminatoria,
  type CruceEliminatoriaSugerido,
} from "./utilidades";

export interface EliminatoriasViewProps {
  edicionId: number;
  edicionNombre: string;
  canchasSedeDefault: number;
  usuario: string;
  soloLectura: boolean;
  categorias: { id: number; nombre: string; codigo: string }[];
  tableros: TableroFase2[];
  bloquesIniciales: BloqueHorario[];
  nominaInicial: JugadorNomina[];
  catInicial: string;
  llaveInicial: string;
}

const RONDAS_ORDEN: RondaEliminatoria[] = ["CUARTOS", "SEMIFINAL", "FINAL"];
const REQUERIDOS: Record<RondaEliminatoria, number> = {
  CUARTOS: 8,
  SEMIFINAL: 4,
  FINAL: 2,
};

function duelosVacios(serieId: string, baseSeed: number): DueloSerie[] {
  return ([1, 2, 3] as const).map((orden) => ({
    id: -(Math.abs(baseSeed * 10 + orden)),
    orden,
    horaEstimada: null,
    situacion: "PROGRAMADO",
    ganadorId: null,
    sets: [],
    jugadoresLocalIds: [],
    jugadoresVisitanteIds: [],
  }));
}

/**
 * Construye el árbol completo de series de 3 duelos (`D1`, `D2`, `D3`).
 * Ignora `partidosFinal` (2/6) heredado de Fase 1: toda llave avanza al ganar 2 de 3.
 */
function construirArbolEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  categoriaNombre: string;
  rondaInicial: RondaEliminatoria;
  cruces: CruceEliminatoriaSugerido[];
  version: number;
}): SerieTorneo[] {
  const { edicionId, categoriaId, categoriaNombre, rondaInicial, cruces, version } = params;
  const baseId = `elim-${edicionId}-${categoriaId}-v${version}`;
  const out: SerieTorneo[] = [];

  const mk = (
    clave: string,
    ronda: RondaEliminatoria,
    local: SerieTorneo["local"],
    visitante: SerieTorneo["visitante"],
    siguienteSerieId: string | null,
    slotSiguiente: SerieTorneo["slotSiguiente"],
    seed: number,
  ): SerieTorneo => ({
    id: `${baseId}-${clave}`,
    edicionId,
    categoriaId,
    categoriaNombre,
    fase: "ELIMINATORIA",
    grupo: null,
    jornada: ronda === "CUARTOS" ? 1 : ronda === "SEMIFINAL" ? 2 : 3,
    ronda,
    etiquetaLlave: clave,
    siguienteSerieId,
    slotSiguiente,
    versionLlave: version,
    estadoLlave: "BORRADOR",
    esVigente: true,
    local,
    visitante,
    bloqueHorarioId: null,
    fecha: null,
    horaInicio: null,
    horaFin: null,
    cancha: null,
    duelos: duelosVacios(`${baseId}-${clave}`, seed),
    estadoConflicto: "NINGUNO",
  });

  if (rondaInicial === "FINAL") {
    const c = cruces[0];
    if (c) {
      out.push(
        mk(
          "FINAL",
          "FINAL",
          { id: c.local.id, nombre: c.local.nombre },
          { id: c.visitante.id, nombre: c.visitante.nombre },
          null,
          null,
          categoriaId * 1000 + version * 100 + 1,
        ),
      );
    }
    return out;
  }

  if (rondaInicial === "SEMIFINAL") {
    const finalId = `${baseId}-FINAL`;
    cruces.slice(0, 2).forEach((c, idx) => {
      const clave = idx === 0 ? "SF1" : "SF2";
      out.push(
        mk(
          clave,
          "SEMIFINAL",
          { id: c.local.id, nombre: c.local.nombre },
          { id: c.visitante.id, nombre: c.visitante.nombre },
          finalId,
          idx === 0 ? "LOCAL" : "VISITANTE",
          categoriaId * 1000 + version * 100 + idx + 1,
        ),
      );
    });
    out.push(
      mk(
        "FINAL",
        "FINAL",
        { id: -101, nombre: "Gan. SF1", placeholder: true },
        { id: -102, nombre: "Gan. SF2", placeholder: true },
        null,
        null,
        categoriaId * 1000 + version * 100 + 10,
      ),
    );
    return out;
  }

  // CUARTOS → SF1, SF2 → FINAL
  const sf1Id = `${baseId}-SF1`;
  const sf2Id = `${baseId}-SF2`;
  const finalId = `${baseId}-FINAL`;

  cruces.slice(0, 4).forEach((c, idx) => {
    const clave = `QF${idx + 1}`;
    const targetSf = idx < 2 ? sf1Id : sf2Id;
    const slot = idx % 2 === 0 ? "LOCAL" : "VISITANTE";
    out.push(
      mk(
        clave,
        "CUARTOS",
        { id: c.local.id, nombre: c.local.nombre },
        { id: c.visitante.id, nombre: c.visitante.nombre },
        targetSf,
        slot,
        categoriaId * 1000 + version * 100 + idx + 1,
      ),
    );
  });
  out.push(
    mk(
      "SF1",
      "SEMIFINAL",
      { id: -201, nombre: "Gan. QF1", placeholder: true },
      { id: -202, nombre: "Gan. QF2", placeholder: true },
      finalId,
      "LOCAL",
      categoriaId * 1000 + version * 100 + 11,
    ),
  );
  out.push(
    mk(
      "SF2",
      "SEMIFINAL",
      { id: -203, nombre: "Gan. QF3", placeholder: true },
      { id: -204, nombre: "Gan. QF4", placeholder: true },
      finalId,
      "VISITANTE",
      categoriaId * 1000 + version * 100 + 12,
    ),
  );
  out.push(
    mk(
      "FINAL",
      "FINAL",
      { id: -205, nombre: "Gan. SF1", placeholder: true },
      { id: -206, nombre: "Gan. SF2", placeholder: true },
      null,
      null,
      categoriaId * 1000 + version * 100 + 20,
    ),
  );
  return out;
}

/** Propaga ganadores 2/3 de rondas anteriores hacia nodos placeholder en el árbol. */
function propagarGanadoresEnArbol(series: SerieTorneo[]): SerieTorneo[] {
  const copia = new Map<string, SerieTorneo>(
    series.map((s) => [s.id, { ...s }]),
  );

  for (const ronda of RONDAS_ORDEN) {
    for (const s of copia.values()) {
      if (s.ronda !== ronda || !s.siguienteSerieId || !s.slotSiguiente) continue;
      const hijo = copia.get(s.siguienteSerieId);
      if (!hijo) continue;
      const res = resumirSerie(s);
      if (res.ganadorSerieId !== null) {
        const ganador =
          res.ganadorSerieId === s.local?.id
            ? s.local
            : res.ganadorSerieId === s.visitante?.id
              ? s.visitante
              : null;
        if (ganador && !ganador.placeholder) {
          copia.set(hijo.id, {
            ...hijo,
            ...(s.slotSiguiente === "LOCAL"
              ? { local: { id: ganador.id, nombre: ganador.nombre } }
              : { visitante: { id: ganador.id, nombre: ganador.nombre } }),
          });
        }
      }
    }
  }

  return [...copia.values()];
}

export function EliminatoriasView({
  edicionId,
  canchasSedeDefault,
  usuario,
  soloLectura,
  categorias,
  tableros,
  bloquesIniciales,
  nominaInicial,
  catInicial,
  llaveInicial,
}: EliminatoriasViewProps) {
  const toast = useToast();

  const [overlay, setOverlay] = useState<OverlayParada>(() => overlayVacio(edicionId));
  const [hidratado, setHidratado] = useState(false);

  const [catActivaId, setCatActivaId] = useState<number>(() => {
    const parsed = Number(catInicial);
    if (parsed && categorias.some((c) => c.id === parsed)) return parsed;
    return categorias[0]?.id ?? 0;
  });

  const [rondaElegida, setRondaElegida] = useState<RondaEliminatoria>("SEMIFINAL");
  const [versionVista, setVersionVista] = useState<number | null>(null);
  const [panelHistorial, setPanelHistorial] = useState(false);
  const [llaveSelId, setLlaveSelId] = useState<string | null>(llaveInicial || null);
  const [rondaMovil, setRondaMovil] = useState<RondaEliminatoria>("CUARTOS");

  const [generando, setGenerando] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [descartando, setDescartando] = useState(false);
  const [dialogoDescartar, setDialogoDescartar] = useState(false);
  const [restaurandoVer, setRestaurandoVer] = useState<number | null>(null);
  const [procesandoRestaurar, setProcesandoRestaurar] = useState(false);

  useEffect(() => {
    setOverlay(leerOverlayParada(edicionId));
    setHidratado(true);
  }, [edicionId]);

  const refrescarOverlay = () => {
    setOverlay(leerOverlayParada(edicionId));
  };

  const tablerosPorCat = useMemo(
    () => new Map(tableros.map((t) => [t.categoria.id, t])),
    [tableros],
  );

  // Bloques y canchas compartidos con 5B
  const bloques: BloqueHorarioOverlay[] = useMemo(() => {
    if (overlay.bloquesOverlay.length > 0) return overlay.bloquesOverlay;
    return bloquesIniciales.map((b) => ({
      ...b,
      fecha: new Date(b.fecha).toISOString().slice(0, 10),
    }));
  }, [bloquesIniciales, overlay.bloquesOverlay]);

  const canchas = useMemo(() => {
    const n = overlay.configHorarios?.numCanchas ?? canchasSedeDefault;
    return Array.from({ length: Math.max(1, n) }, (_, i) => `Cancha ${i + 1}`);
  }, [canchasSedeDefault, overlay.configHorarios?.numCanchas]);

  const nominaGlobal = useMemo(
    () => [...nominaInicial, ...overlay.jugadoresExpress],
    [nominaInicial, overlay.jugadoresExpress],
  );
  const nominaPorEquipo = useMemo(() => {
    const mapa: Record<number, JugadorNomina[]> = {};
    for (const j of nominaGlobal) {
      if (!mapa[j.equipoId]) mapa[j.equipoId] = [];
      mapa[j.equipoId].push(j);
    }
    return mapa;
  }, [nominaGlobal]);

  // Todas las series de la parada (para detectar conflictos reales con 5B!)
  const todasSeriesParada = useMemo(() => {
    const out: SerieTorneo[] = [];
    for (const t of tableros) {
      out.push(
        ...construirSeriesDesdeTablero({
          edicionId,
          tablero: t,
          bloques: bloquesIniciales,
          overlay,
        }),
      );
    }
    return out;
  }, [bloquesIniciales, edicionId, overlay, tableros]);

  // Estado de cada categoría (Sin abrir / BORRADOR / OFICIAL)
  const estadoPorCat = useMemo(() => {
    const mapa = new Map<
      number,
      { estado: EstadoLlave | null; versionVigente: number; versiones: VersionLlaveUI[] }
    >();

    for (const cat of categorias) {
      const ov = overlay.eliminatoriasPorCategoria[cat.id];
      const tablero = tablerosPorCat.get(cat.id);
      const elimReal = (tablero?.partidos ?? []).filter((p) => p.fase === "ELIMINATORIA");

      if (ov && ov.versionVigente && ov.seriesPorVersion[ov.versionVigente]?.length) {
        const versiones: VersionLlaveUI[] = Object.keys(ov.seriesPorVersion)
          .map(Number)
          .sort((a, b) => b - a)
          .map((v) => ({
            version: v,
            estado: v === ov.versionVigente ? (ov.estado ?? "OFICIAL") : "ARCHIVADA",
            vigente: v === ov.versionVigente,
            creadaEn: ov.versionesMeta[v]?.creadaEn ?? new Date().toISOString(),
            autor: ov.versionesMeta[v]?.autor,
            motivo: ov.versionesMeta[v]?.motivo,
          }));
        mapa.set(cat.id, {
          estado: ov.estado ?? "OFICIAL",
          versionVigente: ov.versionVigente,
          versiones,
        });
      } else if (elimReal.some((p) => p.esVigente)) {
        const vigentes = elimReal.filter((p) => p.esVigente);
        const ver = Math.max(...vigentes.map((p) => p.versionLlave));
        const versiones: VersionLlaveUI[] = (tablero?.versiones ?? []).map((v) => ({
          version: v.version,
          estado: v.estado,
          vigente: v.vigente,
          creadaEn: new Date(v.creadaEn).toISOString(),
        }));
        mapa.set(cat.id, {
          estado: vigentes[0].estadoLlave,
          versionVigente: ver,
          versiones,
        });
      } else {
        mapa.set(cat.id, { estado: null, versionVigente: 0, versiones: [] });
      }
    }

    return mapa;
  }, [categorias, overlay.eliminatoriasPorCategoria, tablerosPorCat]);

  const catActiva = categorias.find((c) => c.id === catActivaId) ?? categorias[0];
  const tableroActivo = tablerosPorCat.get(catActiva.id);
  const infoElim = estadoPorCat.get(catActiva.id) ?? {
    estado: null,
    versionVigente: 0,
    versiones: [],
  };

  // Ranking real de 5C (overlay + BD) para sugerencia automática en Estado A
  const datosRanking = useMemo(() => {
    if (!tableroActivo) {
      return { tablasPorGrupo: {}, rankingGeneral: [], numGrupos: 1 };
    }
    const seriesGrp = construirSeriesDesdeTablero({
      edicionId,
      tablero: tableroActivo,
      bloques: bloquesIniciales,
      overlay,
    }).filter((s) => s.fase === "GRUPOS" && s.esVigente);

    const ovGrp = overlay.gruposPorCategoria[catActiva.id];
    const letras =
      ovGrp && ovGrp.grupos.length > 0
        ? ovGrp.grupos.map((g) => g.letra)
        : [...new Set(seriesGrp.map((s) => s.grupo ?? "A"))].sort();

    const nombrePorId = new Map(tableroActivo.equipos.map((e) => [e.id, e.nombre]));
    const tablasPorGrupo: Record<string, ReturnType<typeof calcularTablaExplicada>> = {};

    for (const letra of letras.length > 0 ? letras : ["A"]) {
      const sGrp = seriesGrp.filter((s) => (s.grupo ?? "A") === letra);
      const ids = new Set<number>(
        ovGrp?.grupos.find((g) => g.letra === letra)?.equipoIds ?? [],
      );
      for (const s of sGrp) {
        if (s.local) ids.add(s.local.id);
        if (s.visitante) ids.add(s.visitante.id);
      }
      const equipos =
        ids.size > 0
          ? [...ids].map((id) => ({
              id,
              nombre: nombrePorId.get(id) ?? `Equipo ${id}`,
              grupo: letra,
            }))
          : tableroActivo.equipos.map((e) => ({
              id: e.id,
              nombre: e.nombre,
              grupo: letra,
            }));
      tablasPorGrupo[letra] = calcularTablaExplicada(
        equipos,
        extraerPartidosDeSeries(sGrp),
      );
    }

    const seriesOficialesGrp = seriesGrp.filter((s) => s.estadoLlave === "OFICIAL");
    const baseSeriesRanking =
      seriesOficialesGrp.length > 0 ? seriesOficialesGrp : seriesGrp;
    const equiposRanking = equiposParticipantesDeSeries(
      baseSeriesRanking,
      tableroActivo.equipos,
    );
    const rankingGeneral = calcularTablaExplicada(
      equiposRanking,
      extraerPartidosDeSeries(baseSeriesRanking),
    );

    return {
      tablasPorGrupo,
      rankingGeneral,
      numGrupos: Math.max(1, letras.length),
    };
  }, [bloquesIniciales, catActiva.id, edicionId, overlay, tableroActivo]);

  const rondaElegidaValida: RondaEliminatoria =
    datosRanking.rankingGeneral.length >= REQUERIDOS[rondaElegida]
      ? rondaElegida
      : mayorRondaElegible(datosRanking.rankingGeneral.length);

  const sugerencia = useMemo(
    () =>
      sugerirCrucesEliminatoria({
        ronda: rondaElegidaValida,
        tablasPorGrupo: datosRanking.tablasPorGrupo,
        rankingGeneral: datosRanking.rankingGeneral,
      }),
    [datosRanking, rondaElegidaValida],
  );

  // Determina si estamos viendo la versión vigente o una ARCHIVADA
  const versionActivaNum =
    versionVista !== null &&
    infoElim.versiones.some((v) => v.version === versionVista)
      ? versionVista
      : infoElim.versionVigente;
  const viendoArchivada =
    infoElim.versiones.length > 0 && versionActivaNum !== infoElim.versionVigente;
  const soloLecturaVista = soloLectura || viendoArchivada;

  // Series de la versión visible (con propagación de ganadores y resultados de overlay)
  const seriesVersionVisible: SerieTorneo[] = useMemo(() => {
    const ov = overlay.eliminatoriasPorCategoria[catActiva.id];
    const baseRaw =
      ov && ov.seriesPorVersion[versionActivaNum]?.length
        ? ov.seriesPorVersion[versionActivaNum]
        : tableroActivo
          ? construirSeriesDesdeTablero({
              edicionId,
              tablero: tableroActivo,
              bloques: bloquesIniciales,
              overlay,
            }).filter((s) => s.fase === "ELIMINATORIA" && s.versionLlave === versionActivaNum)
          : [];

    // Rehidrata resultados/alineación/ubicación desde overlay global (sincronía con 5B)
    const hidratadas = baseRaw.map((s) => {
      const asig = overlay.asignacionesOverlay[s.id];
      const duelos = s.duelos.map((d) => {
        const k = `${s.id}:D${d.orden}`;
        const r = overlay.resultadosOverlay[k];
        const a = overlay.alineacionesPorDuelo[k];
        return {
          ...d,
          situacion: r?.situacion ?? d.situacion,
          ganadorId: r?.ganadorId ?? d.ganadorId,
          sets: r?.sets ?? d.sets,
          jugadoresLocalIds: a?.jugadoresLocalIds ?? d.jugadoresLocalIds,
          jugadoresVisitanteIds: a?.jugadoresVisitanteIds ?? d.jugadoresVisitanteIds,
          sinAlineacion: a?.sinAlineacion ?? d.sinAlineacion,
          resultadoAnterior: r?.resultadoAnterior ?? d.resultadoAnterior,
        };
      });
      return {
        ...s,
        estadoLlave: viendoArchivada ? ("ARCHIVADA" as const) : (infoElim.estado ?? s.estadoLlave),
        bloqueHorarioId: asig ? asig.bloqueHorarioId : s.bloqueHorarioId,
        fecha: asig ? asig.fecha : s.fecha,
        horaInicio: asig ? asig.horaInicio : s.horaInicio,
        horaFin: asig ? asig.horaFin : s.horaFin,
        cancha: asig ? asig.cancha : s.cancha,
        estadoConflicto: asig?.estadoConflicto ?? s.estadoConflicto,
        excepcionMotivo: asig?.excepcionMotivo ?? s.excepcionMotivo,
        duelos,
      };
    });

    return propagarGanadoresEnArbol(hidratadas);
  }, [
    bloquesIniciales,
    catActiva.id,
    edicionId,
    infoElim.estado,
    overlay,
    tableroActivo,
    versionActivaNum,
    viendoArchivada,
  ]);

  const rondasPresentes = useMemo(
    () => RONDAS_ORDEN.filter((r) => seriesVersionVisible.some((s) => s.ronda === r)),
    [seriesVersionVisible],
  );
  const rondaInicialActual = rondasPresentes[0] ?? "FINAL";
  const rondaMovilValida = rondasPresentes.includes(rondaMovil)
    ? rondaMovil
    : rondaInicialActual;

  // Conflictos globales combinando 5B + 5D
  const conflictosMap = useMemo(
    () => detectarConflictosEnGrilla(todasSeriesParada.filter((s) => s.esVigente)),
    [todasSeriesParada],
  );

  // Abrir llave desde ?llaveId= al hidratar
  useEffect(() => {
    if (!hidratado || !llaveInicial) return;
    const match = seriesVersionVisible.find(
      (s) => s.id === llaveInicial || s.duelos.some((d) => String(d.id) === llaveInicial),
    );
    if (match) setLlaveSelId(match.id);
  }, [hidratado, llaveInicial, seriesVersionVisible]);

  const serieSeleccionada = useMemo(
    () => seriesVersionVisible.find((s) => s.id === llaveSelId) ?? null,
    [llaveSelId, seriesVersionVisible],
  );

  // Validación en BORRADOR (ronda inicial)
  const errorBorrador = useMemo(() => {
    if (infoElim.estado !== "BORRADOR") return null;
    const iniciales = seriesVersionVisible.filter((s) => s.ronda === rondaInicialActual);
    const cruces = iniciales
      .filter((s) => s.local && s.visitante)
      .map((s) => ({ localId: s.local!.id, visitanteId: s.visitante!.id }));
    const val = validarCrucesEliminatoria(cruces);
    return val.ok ? null : val.error;
  }, [infoElim.estado, rondaInicialActual, seriesVersionVisible]);

  async function handleGenerarBorrador() {
    if (!sugerencia.ok) {
      toast.error(sugerencia.error);
      return;
    }
    setGenerando(true);
    try {
      const nextVer = infoElim.versionVigente + 1;
      const arbol = construirArbolEliminatoria({
        edicionId,
        categoriaId: catActiva.id,
        categoriaNombre: catActiva.nombre,
        rondaInicial: rondaElegidaValida,
        cruces: sugerencia.cruces,
        version: nextVer,
      });
      const res = await ejecutarGenerarEliminatoria({
        edicionId,
        categoriaId: catActiva.id,
        ronda: rondaElegidaValida,
        rankingEquipoIds: datosRanking.rankingGeneral.map((f) => f.equipoId),
        seriesIniciales: arbol,
        usuario,
      });
      refrescarOverlay();
      setVersionVista(null);
      setRondaMovil(rondaElegidaValida);
      if (res.ok) toast.ok(res.mensaje ?? "Borrador de eliminatorias creado.");
      else toast.error(res.mensaje ?? "No se pudo generar el borrador.");
    } finally {
      setGenerando(false);
    }
  }

  function actualizarEquipoBorrador(
    serieId: string,
    lado: "LOCAL" | "VISITANTE",
    nuevoEquipoId: number,
  ) {
    const equipo = tableroActivo?.equipos.find((e) => e.id === nuevoEquipoId);
    if (!equipo) return;
    const nextOv = actualizarOverlayParada(edicionId, (prev) => {
      const cat = prev.eliminatoriasPorCategoria[catActiva.id];
      if (!cat || !cat.versionVigente) return prev;
      const ver = cat.versionVigente;
      const actualizadas = (cat.seriesPorVersion[ver] ?? []).map((s) =>
        s.id === serieId
          ? lado === "LOCAL"
            ? { ...s, local: { id: equipo.id, nombre: equipo.nombre } }
            : { ...s, visitante: { id: equipo.id, nombre: equipo.nombre } }
          : s,
      );
      return {
        ...prev,
        eliminatoriasPorCategoria: {
          ...prev.eliminatoriasPorCategoria,
          [catActiva.id]: {
            ...cat,
            seriesPorVersion: { ...cat.seriesPorVersion, [ver]: actualizadas },
          },
        },
        tickets: [
          {
            id: `ov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            edicionId,
            categoriaId: catActiva.id,
            serieId,
            tipo: "CREACION_CRUCE",
            mensaje: `Ajuste en borrador de eliminatoria: ${equipo.nombre}.`,
            motivo: "Edición de cruce en BORRADOR (5D)",
            creadoEn: new Date().toISOString(),
            usuario,
          },
          ...prev.tickets,
        ],
      };
    });
    setOverlay(nextOv);
  }

  async function handlePublicar() {
    if (errorBorrador) return;
    setPublicando(true);
    try {
      const res = await ejecutarPublicarEliminatoria({
        edicionId,
        categoriaId: catActiva.id,
        usuario,
      });
      refrescarOverlay();
      if (res.ok) toast.ok(res.mensaje ?? "Eliminatorias publicadas.");
      else toast.error(res.mensaje ?? "No se pudieron publicar.");
    } finally {
      setPublicando(false);
    }
  }

  async function handleDescartar(motivo: string) {
    setDescartando(true);
    try {
      const res = await ejecutarDescartarEliminatoria({
        edicionId,
        categoriaId: catActiva.id,
        ronda: rondaInicialActual,
        motivo,
        usuario,
      });
      refrescarOverlay();
      setDialogoDescartar(false);
      setLlaveSelId(null);
      if (res.ok) toast.ok(res.mensaje ?? "Borrador descartado.");
      else toast.error(res.mensaje ?? "No se pudo descartar.");
    } finally {
      setDescartando(false);
    }
  }

  async function handleConfirmarCascada(params: {
    serie: SerieTorneo;
    duelo: DueloSerie;
    motivo: string;
  }) {
    // Clona el árbol actual en una nueva versión limpia desde la serie reabierta hacia abajo
    const nextVer = infoElim.versionVigente + 1;
    const baseOld = `elim-${edicionId}-${catActiva.id}-v${infoElim.versionVigente}`;
    const baseNew = `elim-${edicionId}-${catActiva.id}-v${nextVer}`;
    const mapId = (oldId: string | null) =>
      oldId ? oldId.replace(baseOld, baseNew) : null;

    // Descendientes a resetear (sin resultados)
    const descendientes = new Set<string>();
    let cursor: SerieTorneo | undefined = params.serie;
    while (cursor?.siguienteSerieId) {
      descendientes.add(cursor.siguienteSerieId);
      cursor = seriesVersionVisible.find((x) => x.id === cursor!.siguienteSerieId);
    }

    const nuevasSeries: SerieTorneo[] = seriesVersionVisible.map((s) => {
      const resetear = descendientes.has(s.id);
      const idNuevo = mapId(s.id) ?? `${baseNew}-${s.etiquetaLlave}`;
      return {
        ...s,
        id: idNuevo,
        siguienteSerieId: mapId(s.siguienteSerieId),
        versionLlave: nextVer,
        estadoLlave: "OFICIAL",
        duelos: resetear
          ? duelosVacios(idNuevo, nextVer * 100 + s.jornada * 10)
          : s.duelos.map((d) => ({ ...d, id: -(Math.abs(d.id) + nextVer * 1000) })),
        ...(resetear && s.etiquetaLlave === "FINAL"
          ? {
              local: { id: -301, nombre: "Gan. SF1", placeholder: true },
              visitante: { id: -302, nombre: "Gan. SF2", placeholder: true },
            }
          : {}),
      };
    });

    const res = await ejecutarReabrirLlave({
      edicionId,
      categoriaId: catActiva.id,
      serieId: params.serie.id,
      partidoD1Id: params.serie.duelos[0]?.id ?? -1,
      motivo: params.motivo,
      seriesNuevas: nuevasSeries,
      usuario,
    });
    refrescarOverlay();
    setVersionVista(null);
    setLlaveSelId(null);
    if (res.ok) toast.ok(res.mensaje ?? `Llave reabierta → v${nextVer}.`);
    else toast.error(res.mensaje ?? "No se pudo reabrir la llave.");
  }

  async function handleRestaurar(motivo: string) {
    if (restaurandoVer === null) return;
    setProcesandoRestaurar(true);
    try {
      const res = await ejecutarRestaurarVersion({
        edicionId,
        categoriaId: catActiva.id,
        versionDestino: restaurandoVer,
        motivo,
        usuario,
      });
      refrescarOverlay();
      setRestaurandoVer(null);
      setVersionVista(null);
      setPanelHistorial(false);
      if (res.ok) toast.ok(res.mensaje ?? "Versión restaurada.");
      else toast.error(res.mensaje ?? "No se pudo restaurar.");
    } finally {
      setProcesandoRestaurar(false);
    }
  }

  function renderTarjetaLlave(s: SerieTorneo, mostrarEnlaceSiguiente = false) {
    const res = resumirSerie(s);
    const seleccionada = llaveSelId === s.id;
    const localGana = res.ganadorSerieId !== null && res.ganadorSerieId === s.local?.id;
    const visGana = res.ganadorSerieId !== null && res.ganadorSerieId === s.visitante?.id;
    const targetLabel = s.siguienteSerieId
      ? seriesVersionVisible.find((x) => x.id === s.siguienteSerieId)?.etiquetaLlave ?? null
      : null;

    return (
      <div
        key={s.id}
        className={`w-full overflow-hidden rounded-[11px] border bg-white text-left transition-all ${
          seleccionada
            ? "border-2 shadow-[0_6px_16px_rgba(15,33,71,0.14)]"
            : "hover:border-[#0f2147]/50"
        }`}
        style={{
          borderColor: seleccionada
            ? "var(--lep-navy, #0f2147)"
            : "var(--lep-border-strong, #cbd5e1)",
        }}
      >
        <button
          type="button"
          onClick={() => setLlaveSelId(s.id)}
          className="flex w-full cursor-pointer flex-col text-left"
        >
          <div
            className="flex items-center justify-between border-b px-3 py-1.5 text-[11px] font-extrabold"
            style={
              seleccionada
                ? {
                    background: "var(--lep-navy, #0f2147)",
                    borderBottomColor: "var(--lep-navy, #0f2147)",
                    color: "#ffffff",
                  }
                : {
                    background: "var(--lep-surface-muted, #f8fafc)",
                    borderBottomColor: "var(--lep-border, #e2e8f0)",
                    color: "var(--lep-navy, #0f2147)",
                  }
            }
          >
            <span>{s.etiquetaLlave ?? s.ronda}</span>
            <span
              className="lep-tabular"
              style={
                seleccionada ? { color: "var(--lep-lime, #c4f200)" } : undefined
              }
            >
              {res.ganadorSerieId !== null
                ? `${res.victoriasLocal}–${res.victoriasVisitante}`
                : `${res.duelosJugados}/3`}
            </span>
          </div>

          <div
            className={`flex items-center justify-between border-b px-3 py-2 text-[12.5px] ${
              localGana ? "font-extrabold" : "font-medium"
            }`}
            style={{
              background: localGana ? "#f8fafc" : "#ffffff",
              borderBottomColor: "var(--lep-border, #e2e8f0)",
              color: localGana
                ? "var(--lep-navy, #0f2147)"
                : "var(--lep-text-muted, #5b677c)",
            }}
          >
            <span className="truncate">
              {localGana ? "▸ " : ""}
              {s.local?.nombre ?? "Por definir"}
            </span>
            <span className="lep-tabular shrink-0 text-[11.5px]">
              {localGana ? "gan." : res.duelosJugados > 0 ? res.victoriasLocal : ""}
            </span>
          </div>

          <div
            className={`flex items-center justify-between border-b px-3 py-2 text-[12.5px] ${
              visGana ? "font-extrabold" : "font-medium"
            }`}
            style={{
              background: visGana ? "#f8fafc" : "#ffffff",
              borderBottomColor: "var(--lep-border, #e2e8f0)",
              color: visGana
                ? "var(--lep-navy, #0f2147)"
                : "var(--lep-text-muted, #5b677c)",
            }}
          >
            <span className="truncate">
              {visGana ? "▸ " : ""}
              {s.visitante?.nombre ?? "Por definir"}
            </span>
            <span className="lep-tabular shrink-0 text-[11.5px]">
              {visGana ? "gan." : res.duelosJugados > 0 ? res.victoriasVisitante : ""}
            </span>
          </div>
        </button>

        <div
          className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px]"
          style={{ color: "var(--lep-text-soft, #8592a6)" }}
        >
          <span className="truncate">
            {s.bloqueHorarioId
              ? `${s.fecha ?? ""} · ${s.horaInicio ?? ""} · ${s.cancha ?? ""}`
              : "Sin horario asignado"}
          </span>
          {mostrarEnlaceSiguiente && targetLabel && s.siguienteSerieId && (
            <button
              type="button"
              onClick={() => {
                const sig = seriesVersionVisible.find((x) => x.id === s.siguienteSerieId);
                if (sig?.ronda) setRondaMovil(sig.ronda);
              }}
              className="shrink-0 cursor-pointer rounded-[6px] border px-2 py-0.5 text-[10.5px] font-extrabold"
              style={{
                background: "#f1f5f9",
                borderColor: "var(--lep-border, #e2e8f0)",
                color: "var(--lep-navy, #0f2147)",
              }}
            >
              Pasa a → {targetLabel}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!hidratado) {
    return (
      <div className="flex flex-1 flex-col">
        <TorneoTabs activa="eliminatorias" edicionId={edicionId} />
        <div className="p-6">
          <div className="h-64 animate-pulse rounded-[14px] bg-[#e2e8f0]" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <TorneoTabs
        activa="eliminatorias"
        edicionId={edicionId}
        categoriaId={catActiva.id}
      />

      {/* Banner fijo cuando se visualiza una versión archivada */}
      {viendoArchivada && (
        <ProtectedBanner
          variante="archivada"
          acciones={
            <div className="flex items-center gap-2">
              {!soloLectura && (
                <button
                  type="button"
                  onClick={() => setRestaurandoVer(versionActivaNum)}
                  className="h-7 cursor-pointer rounded-[6px] border bg-white px-2.5 text-[11px] font-extrabold"
                  style={{
                    borderColor: "var(--lep-danger-border, #f5c2c2)",
                    color: "var(--lep-danger, #c81e1e)",
                  }}
                >
                  Restaurar v{versionActivaNum}…
                </button>
              )}
              <button
                type="button"
                onClick={() => setVersionVista(null)}
                className="h-7 cursor-pointer rounded-[6px] border bg-white px-2.5 text-[11px] font-bold"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                Volver a vigente (v{infoElim.versionVigente})
              </button>
            </div>
          }
        >
          Viendo versión archivada v{versionActivaNum} en solo lectura. No se borra ninguna versión.
        </ProtectedBanner>
      )}

      {/* Subbar: categorías + controles de versión/estado */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 sm:px-5"
        style={{
          background: "var(--lep-surface, #ffffff)",
          borderBottomColor: "var(--lep-border, #e2e8f0)",
        }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {categorias.map((c) => {
            const st = estadoPorCat.get(c.id)?.estado;
            const activa = c.id === catActiva.id;
            const sufijo =
              st === "OFICIAL"
                ? " · Oficial"
                : st === "BORRADOR"
                  ? " · Borrador"
                  : " · Sin abrir";

            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCatActivaId(c.id);
                  setVersionVista(null);
                  setLlaveSelId(null);
                  setPanelHistorial(false);
                }}
                className="inline-flex h-8 cursor-pointer items-center rounded-full border px-3 text-[12px] font-bold whitespace-nowrap"
                style={
                  activa
                    ? {
                        background: "var(--lep-navy, #0f2147)",
                        borderColor: "var(--lep-navy, #0f2147)",
                        color: "#ffffff",
                      }
                    : {
                        background: "var(--lep-surface, #ffffff)",
                        borderColor: "var(--lep-border-strong, #cbd5e1)",
                        color: "var(--lep-navy, #0f2147)",
                      }
                }
              >
                {c.nombre}
                <span className="hidden opacity-80 sm:inline">{sufijo}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {infoElim.estado === "OFICIAL" && (
            <>
              <StatusBadge tono={viendoArchivada ? "alerta" : "activo"}>
                {viendoArchivada ? "Archivada" : "Oficial"}
              </StatusBadge>
              <select
                aria-label="Seleccionar versión de la llave"
                value={versionActivaNum}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVersionVista(v === infoElim.versionVigente ? null : v);
                  setLlaveSelId(null);
                }}
                className="h-8 shrink-0 whitespace-nowrap rounded-[7px] border bg-white px-2.5 text-[11.5px] font-bold leading-none"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                {infoElim.versiones.map((v) => (
                  <option key={v.version} value={v.version}>
                    v{v.version} ({v.vigente ? "vigente" : "archivada"})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setPanelHistorial((p) => !p)}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[7px] border bg-white px-2.5 text-[11.5px] font-bold"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                <IconoHistorial size={13} />
                <span className="hidden sm:inline">Historial de versiones</span>
              </button>
            </>
          )}

          {infoElim.estado === "BORRADOR" && (
            <StatusBadge tono="borrador">Borrador</StatusBadge>
          )}
        </div>
      </div>

      {/* ESTADO A · Sin abrir */}
      {infoElim.estado === null && (
        <div className="flex flex-1 items-start justify-center p-4 sm:p-8">
          <div
            className="flex w-full max-w-[820px] flex-col gap-5 rounded-[16px] border p-5 sm:p-8"
            style={{
              background: "var(--lep-surface, #ffffff)",
              borderColor: "var(--lep-border, #e2e8f0)",
            }}
          >
            <div>
              <h1
                className="text-[19px] font-extrabold sm:text-[21px]"
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                Abrir fase eliminatoria · Categoría {catActiva.nombre}
              </h1>
              <p
                className="mt-1 text-[13px]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Toda llave es una serie de 3 partidos (D1, D2, D3) y avanza al ganar 2 de 3 (D3 opcional).
              </p>
            </div>

            <div>
              <div
                className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.05em]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Ronda inicial
              </div>
              <div className="flex flex-wrap gap-2.5">
                {RONDAS_ORDEN.map((r) => {
                  const req = REQUERIDOS[r];
                  const disp = datosRanking.rankingGeneral.length;
                  const disabled = disp < req;
                  const activa = rondaElegidaValida === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      disabled={disabled}
                      onClick={() => setRondaElegida(r)}
                      className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-[10px] border px-4 text-[13px] font-bold disabled:cursor-not-allowed disabled:opacity-50`}
                      style={
                        activa && !disabled
                          ? {
                              background: "var(--lep-navy, #0f2147)",
                              borderColor: "var(--lep-navy, #0f2147)",
                              color: "#ffffff",
                            }
                          : {
                              background: "var(--lep-surface, #ffffff)",
                              borderColor: "var(--lep-border-strong, #cbd5e1)",
                              color: "var(--lep-navy, #0f2147)",
                            }
                      }
                    >
                      <span
                        className="inline-block h-3 w-3 rounded-full border-2"
                        style={
                          activa && !disabled
                            ? {
                                background: "var(--lep-lime, #c4f200)",
                                borderColor: "var(--lep-lime, #c4f200)",
                              }
                            : { borderColor: "var(--lep-border-strong, #cbd5e1)" }
                        }
                      />
                      {ETIQUETA_RONDA[r]} ({req} eq.)
                    </button>
                  );
                })}
              </div>
              <p
                className="mt-2 text-[11.5px]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Equipos disponibles en ranking de {catActiva.nombre}:{" "}
                <strong>{datosRanking.rankingGeneral.length}</strong> ·{" "}
                {datosRanking.numGrupos >= 2
                  ? `${datosRanking.numGrupos} grupos (cruces cruzados A/B)`
                  : "1 grupo (ranking general)"}.
              </p>
            </div>

            {sugerencia.ok ? (
              <div>
                <div
                  className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.05em]"
                  style={{ color: "var(--lep-text-muted, #5b677c)" }}
                >
                  Vista previa de sugerencia automática (
                  {sugerencia.esCruzado ? "cruces cruzados A/B" : "ranking general"})
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {sugerencia.cruces.map((c) => (
                    <div
                      key={c.etiqueta}
                      className="flex flex-col gap-1 rounded-[12px] border p-4"
                      style={{
                        background: "var(--lep-surface-muted, #f8fafc)",
                        borderColor: "var(--lep-border, #e2e8f0)",
                      }}
                    >
                      <span
                        className="text-[11px] font-extrabold uppercase tracking-[0.05em]"
                        style={{ color: "var(--lep-text-muted, #5b677c)" }}
                      >
                        {c.etiqueta}
                      </span>
                      <span
                        className="text-[14px] font-extrabold"
                        style={{ color: "var(--lep-navy, #0f2147)" }}
                      >
                        {c.local.seedLabel} ({c.local.nombre}) vs{" "}
                        {c.visitante.seedLabel} ({c.visitante.nombre})
                      </span>
                      <span
                        className="text-[12px]"
                        style={{ color: "var(--lep-text-muted, #5b677c)" }}
                      >
                        Serie de 3 partidos (D1, D2, D3) · avanza 2 de 3
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div
                className="rounded-[10px] border px-4 py-3 text-[12.5px] font-bold"
                style={{
                  background: "var(--lep-danger-bg, #fef2f2)",
                  borderColor: "var(--lep-danger-border, #f5c2c2)",
                  color: "var(--lep-danger, #c81e1e)",
                }}
              >
                {sugerencia.error}
              </div>
            )}

            {!soloLectura && (
              <div
                className="flex justify-end border-t pt-4"
                style={{ borderTopColor: "var(--lep-border, #e2e8f0)" }}
              >
                <button
                  type="button"
                  disabled={!sugerencia.ok || generando}
                  onClick={() => void handleGenerarBorrador()}
                  className="h-11 cursor-pointer rounded-[9px] px-6 text-[12.5px] font-extrabold uppercase tracking-[0.03em] disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    background: "var(--lep-lime, #c4f200)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  {generando ? "Generando…" : "Generar borrador"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ESTADO B · BORRADOR editable */}
      {infoElim.estado === "BORRADOR" && (
        <div className="flex flex-1 flex-col">
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 sm:px-6"
            style={{
              background: errorBorrador
                ? "var(--lep-danger-bg, #fef2f2)"
                : "var(--lep-surface-muted, #f8fafc)",
              borderBottomColor: errorBorrador
                ? "var(--lep-danger-border, #f5c2c2)"
                : "var(--lep-border, #e2e8f0)",
            }}
          >
            <span
              className="text-[12.5px] font-bold"
              style={{
                color: errorBorrador
                  ? "var(--lep-danger, #c81e1e)"
                  : "var(--lep-navy, #0f2147)",
              }}
            >
              {errorBorrador
                ? `Publicación bloqueada: ${errorBorrador}`
                : "Revisa o ajusta los cruces de la ronda inicial antes de publicar."}
            </span>

            {!soloLectura && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={descartando || publicando}
                  onClick={() => setDialogoDescartar(true)}
                  className="h-9 cursor-pointer rounded-[8px] border bg-white px-3.5 text-[11.5px] font-extrabold uppercase tracking-[0.03em]"
                  style={{
                    borderColor: "var(--lep-danger-border, #f5c2c2)",
                    color: "var(--lep-danger, #c81e1e)",
                  }}
                >
                  Descartar borrador…
                </button>
                <button
                  type="button"
                  disabled={Boolean(errorBorrador) || publicando || descartando}
                  onClick={() => void handlePublicar()}
                  className="h-9 cursor-pointer rounded-[8px] px-4 text-[11.5px] font-extrabold uppercase tracking-[0.03em] disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    background: "var(--lep-lime, #c4f200)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  {publicando ? "Publicando…" : "Publicar eliminatorias"}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6">
            {seriesVersionVisible
              .filter((s) => s.ronda === rondaInicialActual)
              .map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col gap-3 rounded-[12px] border p-4"
                  style={{
                    background: "var(--lep-surface, #ffffff)",
                    borderColor: "var(--lep-border, #e2e8f0)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[12px] font-extrabold uppercase"
                      style={{ color: "var(--lep-navy, #0f2147)" }}
                    >
                      {s.etiquetaLlave} · {ETIQUETA_RONDA[s.ronda!]}
                    </span>
                    <StatusBadge tono="borrador">3 duelos</StatusBadge>
                  </div>

                  {(["LOCAL", "VISITANTE"] as const).map((lado) => {
                    const actual = lado === "LOCAL" ? s.local : s.visitante;
                    return (
                      <label key={lado} className="flex flex-col gap-1">
                        <span
                          className="text-[11px] font-bold uppercase"
                          style={{ color: "var(--lep-text-muted, #5b677c)" }}
                        >
                          {lado === "LOCAL" ? "Equipo local" : "Equipo visitante"}
                        </span>
                        <select
                          disabled={soloLectura}
                          value={actual?.id ?? ""}
                          onChange={(e) =>
                            actualizarEquipoBorrador(s.id, lado, Number(e.target.value))
                          }
                          className="h-10 rounded-[8px] border bg-white px-3 text-[13px] font-bold"
                          style={{
                            borderColor: "var(--lep-border-strong, #cbd5e1)",
                            color: "var(--lep-navy, #0f2147)",
                          }}
                        >
                          {(tableroActivo?.equipos ?? []).map((eq) => (
                            <option key={eq.id} value={eq.id}>
                              {eq.nombre}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ESTADOS C / D / E · OFICIAL (árbol horizontal + pestañas móvil + Drawer + Historial) */}
      {infoElim.estado === "OFICIAL" && (
        <div className="relative flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col overflow-auto p-4 sm:p-6">
            {/* Móvil 390px: pestañas por ronda */}
            <div className="mb-3 flex gap-1.5 sm:hidden">
              {rondasPresentes.map((r) => {
                const act = r === rondaMovilValida;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRondaMovil(r)}
                    className="h-9 flex-1 cursor-pointer rounded-full border text-[12px] font-bold"
                    style={
                      act
                        ? {
                            background: "var(--lep-navy, #0f2147)",
                            borderColor: "var(--lep-navy, #0f2147)",
                            color: "#ffffff",
                          }
                        : {
                            background: "var(--lep-surface, #ffffff)",
                            borderColor: "var(--lep-border-strong, #cbd5e1)",
                            color: "var(--lep-navy, #0f2147)",
                          }
                    }
                  >
                    {ETIQUETA_RONDA[r]}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 sm:hidden">
              {seriesVersionVisible
                .filter((s) => s.ronda === rondaMovilValida)
                .map((s) => renderTarjetaLlave(s, true))}
              <p
                className="mt-2 text-center text-[11.5px]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Tocar cualquier llave abre el mismo Drawer de <strong>5B</strong> en hoja completa.
              </p>
            </div>

            {/* Desktop / Tablet: árbol horizontal con conectores */}
            <div className="hidden min-w-max items-center gap-0 sm:flex">
              {rondasPresentes.map((r, rIdx) => {
                const nodos = seriesVersionVisible.filter((s) => s.ronda === r);
                const esUltima = rIdx === rondasPresentes.length - 1;
                const gapY = r === "CUARTOS" ? "gap-5" : r === "SEMIFINAL" ? "gap-24" : "gap-6";

                return (
                  <div key={r} className="flex items-center">
                    <div className={`flex w-[240px] flex-col ${gapY}`}>
                      <div
                        className="text-[11px] font-extrabold uppercase tracking-[0.06em]"
                        style={{ color: "var(--lep-text-muted, #5b677c)" }}
                      >
                        {ETIQUETA_RONDA[r]}
                      </div>
                      {nodos.map((s) => renderTarjetaLlave(s, false))}
                    </div>

                    {!esUltima && (
                      <div
                        aria-hidden="true"
                        className="flex h-[210px] w-7 items-center"
                      >
                        <div
                          className="h-full w-3.5 rounded-r-[6px] border-y-2 border-r-2"
                          style={{ borderColor: "var(--lep-border-strong, #cbd5e1)" }}
                        />
                        <div
                          className="h-[2px] w-3.5"
                          style={{ background: "var(--lep-border-strong, #cbd5e1)" }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Panel lateral: Historial de versiones (Estado E) */}
          {panelHistorial && (
            <aside
              aria-label="Historial de versiones"
              className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[340px] flex-col border-l bg-white shadow-[-8px_0_24px_rgba(15,33,71,0.12)] xl:static xl:z-auto xl:shadow-none"
              style={{ borderLeftColor: "var(--lep-border-strong, #cbd5e1)" }}
            >
              <div
                className="flex items-center justify-between border-b px-4 py-3"
                style={{
                  background: "var(--lep-surface-muted, #f8fafc)",
                  borderBottomColor: "var(--lep-border, #e2e8f0)",
                }}
              >
                <h2
                  className="text-[13px] font-extrabold uppercase tracking-[0.04em]"
                  style={{ color: "var(--lep-navy, #0f2147)" }}
                >
                  Historial de versiones
                </h2>
                <button
                  type="button"
                  onClick={() => setPanelHistorial(false)}
                  aria-label="Cerrar historial"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[7px] border"
                  style={{ borderColor: "var(--lep-border, #e2e8f0)" }}
                >
                  <IconoCerrar size={14} />
                </button>
              </div>
              <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3.5">
                {infoElim.versiones.map((v) => (
                  <div
                    key={v.version}
                    className="flex flex-col gap-1.5 rounded-[10px] border p-3 text-[12px]"
                    style={{
                      background: v.vigente
                        ? "var(--lep-surface, #ffffff)"
                        : "var(--lep-surface-muted, #f8fafc)",
                      borderColor:
                        v.version === versionActivaNum
                          ? "var(--lep-navy, #0f2147)"
                          : "var(--lep-border, #e2e8f0)",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <strong style={{ color: "var(--lep-navy, #0f2147)" }}>
                        Versión v{v.version}
                      </strong>
                      <StatusBadge tono={v.vigente ? "activo" : "neutro"}>
                        {v.vigente ? "Vigente" : "Archivada"}
                      </StatusBadge>
                    </div>
                    <div style={{ color: "var(--lep-text-muted, #5b677c)" }}>
                      {fechaHoraVE(new Date(v.creadaEn))}
                      {v.autor ? ` · ${v.autor}` : ""}
                    </div>
                    {v.motivo && (
                      <div style={{ color: "var(--lep-text, #0f172a)" }}>
                        {v.motivo}
                      </div>
                    )}
                    <div className="mt-1 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setVersionVista(v.vigente ? null : v.version)
                        }
                        className="h-7 flex-1 cursor-pointer rounded-[6px] border bg-white text-[11px] font-bold"
                        style={{
                          borderColor: "var(--lep-border-strong, #cbd5e1)",
                          color: "var(--lep-navy, #0f2147)",
                        }}
                      >
                        {v.vigente ? "Ver vigente" : "Ver solo lectura"}
                      </button>
                      {!soloLectura && !v.vigente && (
                        <button
                          type="button"
                          onClick={() => setRestaurandoVer(v.version)}
                          className="h-7 cursor-pointer rounded-[6px] border bg-white px-2.5 text-[11px] font-extrabold"
                          style={{
                            borderColor: "var(--lep-danger-border, #f5c2c2)",
                            color: "var(--lep-danger, #c81e1e)",
                          }}
                        >
                          Restaurar…
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          )}

          {/* MISMO MatchDrawer unificado de 5B */}
          {serieSeleccionada && (
            <MatchDrawer
              serie={serieSeleccionada}
              todasLasSeries={seriesVersionVisible}
              conflictos={conflictosMap.get(serieSeleccionada.id) ?? []}
              bloques={bloques}
              canchas={canchas}
              categorias={categorias}
              nominaPorEquipo={nominaPorEquipo}
              nominaGlobal={nominaGlobal}
              usuario={usuario}
              soloLectura={soloLecturaVista}
              onCerrar={() => setLlaveSelId(null)}
              onActualizado={refrescarOverlay}
              onConfirmarCascada={handleConfirmarCascada}
              onJugadorExpressCreado={refrescarOverlay}
            />
          )}
        </div>
      )}

      {/* Descartar borrador */}
      <ConfirmDialog
        abierto={dialogoDescartar}
        variante="motivo"
        riesgo
        titulo="Descartar borrador de eliminatorias"
        descripcion="Se archivará el borrador actual de esta categoría sin borrado físico y quedará registro en el historial."
        etiquetaMotivo="Motivo de descarte (obligatorio)"
        placeholderMotivo="ej. Ajuste pendiente en resultados de fase de grupos…"
        textoConfirmar="Descartar borrador"
        cargando={descartando}
        onCancelar={() => setDialogoDescartar(false)}
        onConfirmar={(motivo) => void handleDescartar(motivo)}
      />

      {/* Restaurar versión archivada */}
      <ConfirmDialog
        abierto={restaurandoVer !== null}
        variante="motivo"
        riesgo
        titulo={`Restaurar versión v${restaurandoVer ?? ""}`}
        descripcion="La versión vigente actual quedará ARCHIVADA intacta en el historial y se reactivará la versión seleccionada."
        etiquetaMotivo="Motivo de restauración (obligatorio)"
        placeholderMotivo="ej. Rectificación aprobada por dirección técnica…"
        textoConfirmar="Restaurar versión"
        cargando={procesandoRestaurar}
        onCancelar={() => setRestaurandoVer(null)}
        onConfirmar={(motivo) => void handleRestaurar(motivo)}
      />
    </div>
  );
}
