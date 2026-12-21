"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconoAjustes, IconoAlerta, IconoTorneo } from "@/components/admin/Iconos";
import { useToast } from "@/components/admin/ToastProvider";
import { EmptyState } from "@/components/admin/ui";
import { rutaGrupos } from "@/lib/admin/rutas";
import type { BloqueHorario, TableroFase2 } from "@/lib/fase2/tipos";
import {
  construirSeriesDesdeTablero,
  ejecutarAsignarSerie,
  ejecutarConfigurarHorarios,
  ejecutarDesasignarSerie,
} from "./adaptador";
import { MatchDrawer } from "./MatchDrawer";
import { ModalConfigurarHorarios } from "./ModalConfigurarHorarios";
import { SerieCard } from "./SerieCard";
import { StandingsTable } from "./StandingsTable";
import { TorneoTabs } from "./TorneoTabs";
import type {
  BloqueHorarioOverlay,
  ConfigHorariosParada,
  JugadorNomina,
  SerieTorneo,
} from "./tipos";
import { useArrastreSerie } from "./useArrastreSerie";
import {
  calcularTablaExplicada,
  detectarConflictosEnGrilla,
  extraerPartidosDeSeries,
  obtenerCorteClasificacion,
  resumirSerie,
} from "./utilidades";

export interface FiltrosInicialesGrilla {
  fecha: string;
  cat: string;
  grp: string;
  estado: string;
  serieId: string;
  partidoId: string;
  sinUbicar: boolean;
  conflictos: boolean;
  equipoId: string;
}

export interface GrillaViewProps {
  edicionId: number;
  edicionNombre: string;
  fechaInicioEdicion: string;
  fechaFinEdicion: string;
  sedeId: number;
  sedeNombre: string;
  canchasSedeDefault: number;
  usuario: string;
  soloLectura: boolean;
  categorias: { id: number; nombre: string; codigo: string }[];
  tableros: TableroFase2[];
  bloquesIniciales: BloqueHorario[];
  nominaInicial: JugadorNomina[];
  filtrosIniciales: FiltrosInicialesGrilla;
}

export function GrillaView({
  edicionId,
  fechaInicioEdicion,
  fechaFinEdicion,
  sedeId,
  sedeNombre,
  canchasSedeDefault,
  usuario,
  soloLectura,
  categorias,
  tableros,
  bloquesIniciales,
  nominaInicial,
  filtrosIniciales,
}: GrillaViewProps) {
  const router = useRouter();
  const toast = useToast();
  const matrixScrollRef = useRef<HTMLDivElement | null>(null);

  // Filtros instantáneos (cero botón "Aplicar" / "VER")
  const [filtroFecha, setFiltroFecha] = useState(filtrosIniciales.fecha);
  const [filtroCat, setFiltroCat] = useState(filtrosIniciales.cat);
  const [filtroGrp, setFiltroGrp] = useState(filtrosIniciales.grp);
  const [filtroEstado, setFiltroEstado] = useState(filtrosIniciales.estado);
  const [filtroEquipoId, setFiltroEquipoId] = useState(filtrosIniciales.equipoId);
  const [bandejaAbierta, setBandejaAbierta] = useState(true);
  const [mostrarTablaViva, setMostrarTablaViva] = useState(false);
  const [panelFiltrosMovil, setPanelFiltrosMovil] = useState(false);

  // Modales y selección
  const [modalHorarios, setModalHorarios] = useState(false);
  const [generandoGrilla, setGenerandoGrilla] = useState(false);
  const [serieSelId, setSerieSelId] = useState<string | null>(() => {
    if (filtrosIniciales.serieId) return filtrosIniciales.serieId;
    if (filtrosIniciales.partidoId) {
      const pid = Number(filtrosIniciales.partidoId);
      for (const tablero of tableros) {
        const match = construirSeriesDesdeTablero({
          edicionId,
          tablero,
          bloques: bloquesIniciales,
        }).find((s) => s.duelos.some((d) => d.id === pid));
        if (match) return match.id;
      }
    }
    return null;
  });
  const [autoConflictoAbierto, setAutoConflictoAbierto] = useState<boolean>(
    Boolean(filtrosIniciales.conflictos),
  );
  const [serieMoviendoToque, setSerieMoviendoToque] = useState<SerieTorneo | null>(null);
  const [idxConflictoSalto, setIdxConflictoSalto] = useState(0);
  const [esMovil, setEsMovil] = useState(false);

  useEffect(() => {
    function evaluar() {
      setEsMovil(window.innerWidth < 640);
    }
    evaluar();
    window.addEventListener("resize", evaluar);
    return () => window.removeEventListener("resize", evaluar);
  }, []);

  // Bug prevention #3: en móvil 390px, durante Tap-to-Move elevar --lep-toast-offset-bottom
  // para que el toast "Deshacer" no tape la barra inferior fija.
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (serieMoviendoToque) {
      document.documentElement.style.setProperty("--lep-toast-offset-bottom", "148px");
    } else {
      document.documentElement.style.setProperty("--lep-toast-offset-bottom", "0px");
    }
    return () => {
      document.documentElement.style.setProperty("--lep-toast-offset-bottom", "0px");
    };
  }, [serieMoviendoToque]);

  const refrescar = () => {
    router.refresh();
  };

  // Bloques reales de PostgreSQL
  const bloques: BloqueHorarioOverlay[] = useMemo(
    () =>
      bloquesIniciales.map((b) => ({
        ...b,
        fecha: new Date(b.fecha).toISOString().slice(0, 10),
      })),
    [bloquesIniciales],
  );

  // Todas las series de la parada (multi-categoría, directo de PostgreSQL)
  const todasLasSeries = useMemo(() => {
    const out: SerieTorneo[] = [];
    for (const tablero of tableros) {
      out.push(
        ...construirSeriesDesdeTablero({
          edicionId,
          tablero,
          bloques: bloquesIniciales,
        }),
      );
    }
    return out;
  }, [bloquesIniciales, edicionId, tableros]);

  // Estado previo de grupos en toda la parada
  const seriesGrupos = useMemo(
    () => todasLasSeries.filter((s) => s.fase === "GRUPOS" && s.esVigente),
    [todasLasSeries],
  );
  const sinGrupos = seriesGrupos.length === 0;
  const hayBorradorSinPublicar =
    !sinGrupos && seriesGrupos.every((s) => s.estadoLlave === "BORRADOR");
  const seriesOficiales = useMemo(
    () => todasLasSeries.filter((s) => s.esVigente && s.estadoLlave === "OFICIAL"),
    [todasLasSeries],
  );
  const sinHorarios = !sinGrupos && !hayBorradorSinPublicar && bloques.length === 0;

  // Fechas y canchas
  const fechasDisponibles = useMemo(
    () => [...new Set(bloques.map((b) => b.fecha))].sort(),
    [bloques],
  );
  const fechaActiva =
    filtroFecha && fechasDisponibles.includes(filtroFecha)
      ? filtroFecha
      : fechasDisponibles[0] ?? "";

  const bloquesDelDia = useMemo(
    () =>
      bloques
        .filter((b) => !fechaActiva || b.fecha === fechaActiva)
        .sort((a, b) => a.orden - b.orden || a.horaInicio.localeCompare(b.horaInicio)),
    [bloques, fechaActiva],
  );

  const canchas = useMemo(() => {
    const maxBloque = bloques.reduce((m, b) => Math.max(m, b.partidosPorBloque), 0);
    const n = maxBloque > 0 ? maxBloque : canchasSedeDefault;
    const base = Array.from({ length: Math.max(1, n) }, (_, i) => `Cancha ${i + 1}`);
    const extras = new Set<string>();
    for (const s of seriesOficiales) {
      if (s.cancha && !base.includes(s.cancha)) extras.add(s.cancha);
    }
    return [...base, ...extras];
  }, [bloques, canchasSedeDefault, seriesOficiales]);

  // Detectar conflictos globales (cancha y equipo)
  const conflictosMap = useMemo(
    () => detectarConflictosEnGrilla(seriesOficiales),
    [seriesOficiales],
  );
  const seriesConConflicto = useMemo(
    () =>
      seriesOficiales.filter(
        (s) =>
          (conflictosMap.get(s.id)?.length ?? 0) > 0 &&
          s.estadoConflicto !== "EXCEPCION_CONFIRMADA",
      ),
    [conflictosMap, seriesOficiales],
  );

  // Resolver serie abierta (manual o ?conflictos=1 inicial) sin setState en effect
  const serieSelIdEfectiva =
    serieSelId ?? (autoConflictoAbierto ? (seriesConConflicto[0]?.id ?? null) : null);

  // Bandeja "Series sin ubicar"
  const seriesSinUbicar = useMemo(
    () => seriesOficiales.filter((s) => s.bloqueHorarioId === null || !s.cancha),
    [seriesOficiales],
  );

  // Nómina global (BD real)
  const nominaGlobal = nominaInicial;
  const nominaPorEquipo = useMemo(() => {
    const mapa: Record<number, JugadorNomina[]> = {};
    for (const j of nominaGlobal) {
      if (!mapa[j.equipoId]) mapa[j.equipoId] = [];
      mapa[j.equipoId].push(j);
    }
    return mapa;
  }, [nominaGlobal]);

  const serieSeleccionada = useMemo(
    () => seriesOficiales.find((s) => s.id === serieSelIdEfectiva) ?? null,
    [serieSelIdEfectiva, seriesOficiales],
  );

  const gruposDisponibles = useMemo(
    () => [...new Set(seriesOficiales.map((s) => s.grupo).filter((g): g is string => Boolean(g)))].sort(),
    [seriesOficiales],
  );

  const nombreEquipoFiltrado = useMemo(() => {
    if (!filtroEquipoId) return null;
    const eid = Number(filtroEquipoId);
    for (const s of seriesOficiales) {
      if (s.local?.id === eid) return s.local.nombre;
      if (s.visitante?.id === eid) return s.visitante.nombre;
    }
    return `Equipo #${eid}`;
  }, [filtroEquipoId, seriesOficiales]);

  const seriesCoincidentesEquipo = useMemo(() => {
    if (!filtroEquipoId) return 0;
    const eid = Number(filtroEquipoId);
    return seriesOficiales.filter((s) => s.local?.id === eid || s.visitante?.id === eid).length;
  }, [filtroEquipoId, seriesOficiales]);

  function coincideFiltroCategoria(s: SerieTorneo): boolean {
    if (filtroCat && String(s.categoriaId) !== filtroCat) return false;
    return true;
  }

  function coincideFiltroEstricto(s: SerieTorneo): boolean {
    if (filtroGrp && (s.grupo ?? "") !== filtroGrp) return false;
    if (filtroEquipoId) {
      const eid = Number(filtroEquipoId);
      if (s.local?.id !== eid && s.visitante?.id !== eid) return false;
    }
    if (filtroEstado) {
      const res = resumirSerie(s);
      if (filtroEstado === "pendiente" && res.estadoSerie !== "PENDIENTE") return false;
      if (filtroEstado === "en_curso" && res.estadoSerie !== "EN_CURSO") return false;
      if (filtroEstado === "completada" && res.estadoSerie !== "COMPLETADA") return false;
      if (filtroEstado === "conflicto" && (conflictosMap.get(s.id)?.length ?? 0) === 0) {
        return false;
      }
    }
    return true;
  }

  const cantidadFiltrosActivos = [
    filtroCat,
    filtroGrp,
    filtroEstado,
    filtroEquipoId,
  ].filter(Boolean).length;

  async function moverSerieADestino(
    serie: SerieTorneo,
    bloque: BloqueHorarioOverlay,
    cancha: string,
  ) {
    const prevBloqueId = serie.bloqueHorarioId;
    const prevFecha = serie.fecha;
    const prevInicio = serie.horaInicio;
    const prevFin = serie.horaFin;
    const prevCancha = serie.cancha;

    const choca = seriesOficiales.some(
      (o) =>
        o.id !== serie.id &&
        o.bloqueHorarioId === bloque.id &&
        ((o.cancha ?? "").toLowerCase() === cancha.toLowerCase() ||
          (serie.local?.id !== undefined &&
            (o.local?.id === serie.local.id || o.visitante?.id === serie.local.id)) ||
          (serie.visitante?.id !== undefined &&
            (o.local?.id === serie.visitante.id ||
              o.visitante?.id === serie.visitante.id))),
    );

    const res = await ejecutarAsignarSerie({
      edicionId,
      serie,
      bloqueHorarioId: bloque.id,
      fecha: bloque.fecha,
      horaInicio: bloque.horaInicio,
      horaFin: bloque.horaFin,
      cancha,
      hayConflicto: choca,
      usuario,
    });
    refrescar();
    setSerieMoviendoToque(null);

    if (!res.ok) {
      toast.error(res.mensaje ?? "No se pudo mover la serie.");
      return;
    }

    toast.undo(
      choca
        ? `Movida a ${cancha} · ${bloque.horaInicio} (solapamiento pendiente)`
        : `Serie movida a ${cancha} · ${bloque.horaInicio}`,
      () => {
        if (prevBloqueId !== null && prevCancha && prevFecha && prevInicio && prevFin) {
          void ejecutarAsignarSerie({
            edicionId,
            serie,
            bloqueHorarioId: prevBloqueId,
            fecha: prevFecha,
            horaInicio: prevInicio,
            horaFin: prevFin,
            cancha: prevCancha,
            hayConflicto: false,
            usuario,
          }).then(() => refrescar());
        } else {
          void ejecutarDesasignarSerie({ edicionId, serie, usuario }).then(() =>
            refrescar(),
          );
        }
      },
    );
  }

  async function moverSerieASinUbicar(serie: SerieTorneo) {
    const prevBloqueId = serie.bloqueHorarioId;
    const prevFecha = serie.fecha;
    const prevInicio = serie.horaInicio;
    const prevFin = serie.horaFin;
    const prevCancha = serie.cancha;

    const res = await ejecutarDesasignarSerie({ edicionId, serie, usuario });
    refrescar();
    if (!res.ok) return;

    toast.undo('Enviada a "Sin ubicar"', () => {
      if (prevBloqueId !== null && prevCancha && prevFecha && prevInicio && prevFin) {
        void ejecutarAsignarSerie({
          edicionId,
          serie,
          bloqueHorarioId: prevBloqueId,
          fecha: prevFecha,
          horaInicio: prevInicio,
          horaFin: prevFin,
          cancha: prevCancha,
          hayConflicto: false,
          usuario,
        }).then(() => refrescar());
      }
    });
  }

  const drag = useArrastreSerie({
    deshabilitado: soloLectura || esMovil,
    scrollContainerRef: matrixScrollRef,
  });

  function saltarSiguienteConflicto() {
    if (seriesConConflicto.length === 0) return;
    const obj = seriesConConflicto[idxConflictoSalto % seriesConConflicto.length];
    if (obj.fecha) setFiltroFecha(obj.fecha);
    setSerieSelId(obj.id);
    setIdxConflictoSalto((n) => n + 1);
  }

  async function handleConfirmarHorarios(config: ConfigHorariosParada) {
    setGenerandoGrilla(true);
    try {
      const res = await ejecutarConfigurarHorarios({
        edicionId,
        sedeId,
        config,
        seriesAPlanificar: seriesOficiales,
        usuario,
      });
      setModalHorarios(false);
      if (res.ok) {
        toast.ok(res.mensaje ?? "Grilla guardada.");
        refrescar();
      } else {
        toast.error(res.mensaje ?? "No se pudo configurar la grilla.");
      }
    } finally {
      setGenerandoGrilla(false);
    }
  }

  // Datos para panel acoplable "Tabla en vivo"
  const tablaViva = useMemo(() => {
    if (!mostrarTablaViva) return null;
    const refSerie = serieSeleccionada ?? seriesOficiales[0];
    if (!refSerie) return null;
    const catId = refSerie.categoriaId;
    const grp = refSerie.grupo ?? "A";
    const tableroCat = tableros.find((t) => t.categoria.id === catId);
    const seriesCat = seriesOficiales.filter((s) => s.categoriaId === catId && s.fase === "GRUPOS");
    const gruposUnicos = [...new Set(seriesCat.map((s) => s.grupo ?? "A"))];
    const seriesGrp = seriesCat.filter((s) => (s.grupo ?? "A") === grp);
    const equipoIds = new Set<number>();
    for (const s of seriesGrp) {
      if (s.local) equipoIds.add(s.local.id);
      if (s.visitante) equipoIds.add(s.visitante.id);
    }
    const equipos = (tableroCat?.equipos ?? [])
      .filter((e) => equipoIds.size === 0 || equipoIds.has(e.id))
      .map((e) => ({ id: e.id, nombre: e.nombre, grupo: grp }));
    const filas = calcularTablaExplicada(equipos, extraerPartidosDeSeries(seriesGrp));
    return {
      titulo: `${refSerie.categoriaNombre} · Grupo ${grp}`,
      categoriaId: catId,
      grupo: grp,
      corteTop: obtenerCorteClasificacion(gruposUnicos.length),
      filas,
    };
  }, [mostrarTablaViva, serieSeleccionada, seriesOficiales, tableros]);

  const hayResultadosCargados = useMemo(
    () =>
      seriesOficiales.some((s) =>
        s.duelos.some((d) => d.situacion === "JUGADO" || d.situacion === "WO"),
      ),
    [seriesOficiales],
  );

  return (
    <div className="flex flex-1 flex-col">
      <TorneoTabs
        activa="horarios"
        edicionId={edicionId}
        categoriaId={filtroCat ? Number(filtroCat) : undefined}
        alertas={{ horarios: seriesConConflicto.length > 0 }}
      />

      {/* Estados previos */}
      {sinGrupos && (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-[480px]">
            <EmptyState
              icono={<IconoTorneo size={22} />}
              titulo="Todavía no hay grupos generados"
              descripcion="Genera primero los grupos y cruces de la parada en el paso 1 para poder armar la grilla horaria."
              accionPrincipal={
                <Link
                  href={rutaGrupos(edicionId)}
                  className="inline-flex h-10 items-center rounded-[8px] px-5 text-[12px] font-extrabold uppercase tracking-[0.03em]"
                  style={{
                    background: "var(--lep-lime, #c4f200)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  Ir a Grupos (5A) →
                </Link>
              }
            />
          </div>
        </div>
      )}

      {hayBorradorSinPublicar && (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-[480px]">
            <EmptyState
              icono={<IconoAlerta size={22} />}
              titulo="Los grupos siguen en borrador"
              descripcion="Publica los grupos en el paso 1 antes de configurar canchas y horarios en la grilla oficial."
              accionPrincipal={
                <Link
                  href={rutaGrupos(edicionId)}
                  className="inline-flex h-10 items-center rounded-[8px] px-5 text-[12px] font-extrabold uppercase tracking-[0.03em]"
                  style={{
                    background: "var(--lep-lime, #c4f200)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  Publicar en Grupos (5A) →
                </Link>
              }
            />
          </div>
        </div>
      )}

      {sinHorarios && (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-[520px]">
            <EmptyState
              icono={<IconoAjustes size={22} />}
              titulo="Grupos publicados · falta configurar horarios"
              descripcion={`Tienes ${seriesOficiales.length} serie(s) oficiales listas para ubicar en ${sedeNombre}. Define el rango horario, canchas y fechas por jornada.`}
              accionPrincipal={
                !soloLectura ? (
                  <button
                    type="button"
                    onClick={() => setModalHorarios(true)}
                    className="h-11 cursor-pointer rounded-[9px] px-6 text-[12.5px] font-extrabold uppercase tracking-[0.03em]"
                    style={{
                      background: "var(--lep-lime, #c4f200)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  >
                    Configurar horarios y canchas
                  </button>
                ) : undefined
              }
            />
          </div>
        </div>
      )}

      {/* Vista principal: Matriz Cancha × Bloque + Drawer */}
      {!sinGrupos && !hayBorradorSinPublicar && !sinHorarios && (
        <>
          {/* Barra de filtros instantánea */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-5"
            style={{
              background: "var(--lep-surface, #ffffff)",
              borderBottomColor: "var(--lep-border, #e2e8f0)",
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Filtrar por fecha"
                value={fechaActiva}
                onChange={(e) => setFiltroFecha(e.target.value)}
                className="h-8 rounded-[7px] border bg-white px-2.5 text-[11.5px] font-bold"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                {fechasDisponibles.map((f) => (
                  <option key={f} value={f}>
                    Fecha: {f}
                  </option>
                ))}
              </select>

              {/* Desktop inline filters */}
              <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
                <select
                  aria-label="Filtrar por categoría"
                  value={filtroCat}
                  onChange={(e) => setFiltroCat(e.target.value)}
                  className="h-8 rounded-[7px] border bg-white px-2.5 text-[11.5px] font-bold"
                  style={{
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  <option value="">Cat: Todas</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      Cat: {c.nombre}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por grupo"
                  value={filtroGrp}
                  onChange={(e) => setFiltroGrp(e.target.value)}
                  className="h-8 rounded-[7px] border bg-white px-2.5 text-[11.5px] font-bold"
                  style={{
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  <option value="">Grp: Todos</option>
                  {gruposDisponibles.map((g) => (
                    <option key={g} value={g}>
                      Grp: {g}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por estado"
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                  className="h-8 rounded-[7px] border bg-white px-2.5 text-[11.5px] font-bold"
                  style={{
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  <option value="">Estado: Todos</option>
                  <option value="pendiente">Pendiente</option>
                  <option value="en_curso">En curso</option>
                  <option value="completada">Completada</option>
                  <option value="conflicto">Con conflicto</option>
                </select>

                {filtroEquipoId && (
                  <button
                    type="button"
                    onClick={() => setFiltroEquipoId("")}
                    className="h-8 cursor-pointer rounded-[7px] border px-2.5 text-[11.5px] font-bold"
                    style={{
                      background: "var(--lep-navy, #0f2147)",
                      borderColor: "var(--lep-navy, #0f2147)",
                      color: "#ffffff",
                    }}
                  >
                    Equipo: {nombreEquipoFiltrado} · {seriesCoincidentesEquipo}{" "}
                    {seriesCoincidentesEquipo === 1 ? "serie" : "series"} ×
                  </button>
                )}
              </div>

              {/* Móvil: botón Filtros (N) */}
              <button
                type="button"
                onClick={() => setPanelFiltrosMovil((v) => !v)}
                className="inline-flex h-8 cursor-pointer items-center rounded-[7px] border bg-white px-2.5 text-[11.5px] font-bold sm:hidden"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                Filtros{cantidadFiltrosActivos > 0 ? ` (${cantidadFiltrosActivos})` : ""}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {seriesConConflicto.length > 0 && (
                <button
                  type="button"
                  onClick={saltarSiguienteConflicto}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[7px] border px-2.5 text-[11.5px] font-extrabold"
                  style={{
                    background: "var(--lep-danger-bg, #fef2f2)",
                    borderColor: "var(--lep-danger-border, #f5c2c2)",
                    color: "var(--lep-danger, #c81e1e)",
                  }}
                >
                  ! Conflictos: {seriesConConflicto.length}
                </button>
              )}

              <button
                type="button"
                onClick={() => setMostrarTablaViva((v) => !v)}
                className="hidden h-8 cursor-pointer items-center rounded-[7px] border px-2.5 text-[11.5px] font-bold sm:inline-flex"
                style={
                  mostrarTablaViva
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
                Tabla en vivo
              </button>

              {!soloLectura && (
                <button
                  type="button"
                  onClick={() => setModalHorarios(true)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[7px] border bg-white px-2.5 text-[11.5px] font-bold"
                  style={{
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  <IconoAjustes size={13} />
                  <span className="hidden sm:inline">Horarios</span>
                </button>
              )}
            </div>
          </div>

          {/* Panel desplegable de filtros en móvil */}
          {panelFiltrosMovil && (
            <div
              className="grid grid-cols-2 gap-2 border-b p-3 sm:hidden"
              style={{
                background: "var(--lep-surface-muted, #f8fafc)",
                borderBottomColor: "var(--lep-border, #e2e8f0)",
              }}
            >
              <select
                value={filtroCat}
                onChange={(e) => setFiltroCat(e.target.value)}
                className="h-9 rounded-[7px] border bg-white px-2 text-[12px] font-bold"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                <option value="">Cat: Todas</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
              <select
                value={filtroGrp}
                onChange={(e) => setFiltroGrp(e.target.value)}
                className="h-9 rounded-[7px] border bg-white px-2 text-[12px] font-bold"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                <option value="">Grp: Todos</option>
                {gruposDisponibles.map((g) => (
                  <option key={g} value={g}>
                    Grupo {g}
                  </option>
                ))}
              </select>
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="col-span-2 h-9 rounded-[7px] border bg-white px-2 text-[12px] font-bold"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                <option value="">Estado: Todos</option>
                <option value="pendiente">Pendiente</option>
                <option value="en_curso">En curso</option>
                <option value="completada">Completada</option>
                <option value="conflicto">Con conflicto</option>
              </select>
            </div>
          )}

          {/* Bandeja condicional "Series sin ubicar" (oculta si 0) */}
          {seriesSinUbicar.length > 0 && (
            <div
              {...drag.obtenerPropsDestino("tray:sin-ubicar", (serieId) => {
                const s = seriesOficiales.find((x) => x.id === serieId);
                if (s && s.bloqueHorarioId !== null) void moverSerieASinUbicar(s);
              })}
              className={`border-b px-3 py-2 sm:px-5 ${
                drag.estaSobre("tray:sin-ubicar") ? "ring-2 ring-inset ring-[#0f2147]" : ""
              }`}
              style={{
                background: "var(--lep-surface-muted, #f8fafc)",
                borderBottomColor: "var(--lep-border, #e2e8f0)",
              }}
            >
              <button
                type="button"
                onClick={() => setBandejaAbierta((v) => !v)}
                className="cursor-pointer text-[11.5px] font-extrabold"
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                {bandejaAbierta ? "▾" : "▸"} {seriesSinUbicar.length} serie
                {seriesSinUbicar.length === 1 ? "" : "s"} sin ubicar
              </button>
              {bandejaAbierta && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {seriesSinUbicar.map((s) => (
                    <SerieCard
                      key={s.id}
                      serie={s}
                      variante="tray"
                      seleccionada={serieSelIdEfectiva === s.id}
                      soloLectura={soloLectura}
                      arrastrando={drag.arrastrandoId === s.id}
                      dragHandleProps={drag.obtenerPropsArrastre(s.id)}
                      onClick={() => setSerieSelId(s.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Cuerpo dividido: Matriz + Tabla en vivo | Drawer */}
          <div className="relative flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
              {/* Matriz scrollable H/V con cabeceras sticky */}
              <div
                ref={matrixScrollRef}
                className="flex-1 overflow-auto"
                style={{ background: "var(--lep-bg, #f5f7fa)" }}
              >
                <table className="w-full min-w-[max-content] border-collapse">
                  <thead>
                    <tr>
                      <th
                        className="sticky left-0 top-0 z-30 w-[72px] min-w-[72px] border-b border-r px-2 py-2.5 text-center text-[10.5px] font-extrabold uppercase tracking-[0.04em] sm:w-[92px] sm:min-w-[92px]"
                        style={{
                          background: "var(--lep-surface-muted, #f8fafc)",
                          borderColor: "var(--lep-border, #e2e8f0)",
                          color: "var(--lep-navy, #0f2147)",
                        }}
                      >
                        Bloque
                      </th>
                      {canchas.map((cancha) => (
                        <th
                          key={cancha}
                          className="sticky top-0 z-20 w-[78vw] min-w-[260px] border-b border-r px-3 py-2.5 text-center text-[11px] font-extrabold uppercase tracking-[0.04em] sm:w-auto sm:min-w-[215px]"
                          style={{
                            background: "var(--lep-surface-muted, #f8fafc)",
                            borderColor: "var(--lep-border, #e2e8f0)",
                            color: "var(--lep-navy, #0f2147)",
                          }}
                        >
                          {cancha}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bloquesDelDia.map((bloque) => (
                      <tr key={bloque.id}>
                        <th
                          className="sticky left-0 z-10 border-b border-r px-2 py-3 text-center align-middle text-[11px] font-bold"
                          style={{
                            background: "var(--lep-surface-muted, #f8fafc)",
                            borderColor: "var(--lep-border, #e2e8f0)",
                            color: "var(--lep-text-muted, #5b677c)",
                          }}
                        >
                          <div
                            className="lep-tabular text-[12px] font-extrabold"
                            style={{ color: "var(--lep-navy, #0f2147)" }}
                          >
                            {bloque.horaInicio}
                          </div>
                          <div className="lep-tabular text-[10.5px]">
                            a {bloque.horaFin}
                          </div>
                          <div className="mt-1 text-[10px]">B{bloque.orden}</div>
                        </th>

                        {canchas.map((cancha) => {
                          const zoneId = `cell:${bloque.id}:${cancha}`;
                          const sobreCelda = drag.estaSobre(zoneId);
                          const enCelda = seriesOficiales.filter(
                            (s) =>
                              s.bloqueHorarioId === bloque.id &&
                              (s.cancha ?? "").toLowerCase() === cancha.toLowerCase(),
                          );
                          const haySolapamiento = enCelda.length > 1;
                          const modoDestino = Boolean(serieMoviendoToque);

                          return (
                            <td
                              key={cancha}
                              {...drag.obtenerPropsDestino(zoneId, (serieId) => {
                                const s = seriesOficiales.find((x) => x.id === serieId);
                                if (s) void moverSerieADestino(s, bloque, cancha);
                              })}
                              className={`border-b border-r p-2 align-top transition-colors ${
                                sobreCelda ? "ring-2 ring-inset ring-[#0f2147]" : ""
                              }`}
                              style={{
                                background: haySolapamiento
                                  ? "#fff9f9"
                                  : sobreCelda
                                    ? "#eef2f6"
                                    : "var(--lep-bg, #f5f7fa)",
                                borderColor: "var(--lep-border, #e2e8f0)",
                              }}
                            >
                              {modoDestino ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (serieMoviendoToque) {
                                      void moverSerieADestino(
                                        serieMoviendoToque,
                                        bloque,
                                        cancha,
                                      );
                                    }
                                  }}
                                  className="flex min-h-[108px] w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] border-2 px-3 py-4 text-center text-[12px] font-extrabold"
                                  style={
                                    enCelda.length > 0
                                      ? {
                                          background: "var(--lep-danger-bg, #fef2f2)",
                                          borderColor: "var(--lep-danger-border, #f5c2c2)",
                                          color: "var(--lep-danger, #c81e1e)",
                                        }
                                      : {
                                          background: "var(--lep-surface, #ffffff)",
                                          borderStyle: "dashed",
                                          borderColor: "var(--lep-navy, #0f2147)",
                                          color: "var(--lep-navy, #0f2147)",
                                        }
                                  }
                                >
                                  <span>
                                    {cancha} · B{bloque.orden}
                                  </span>
                                  <span className="text-[11px] font-semibold">
                                    {enCelda.length > 0
                                      ? "Ocupada (solapa)"
                                      : "Tocar para mover aquí"}
                                  </span>
                                </button>
                              ) : (
                                <div className="flex flex-col gap-2">
                                  {haySolapamiento && (
                                    <div
                                      className="rounded-[6px] border px-2 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.03em]"
                                      style={{
                                        background: "var(--lep-danger-bg, #fef2f2)",
                                        borderColor: "var(--lep-danger-border, #f5c2c2)",
                                        color: "var(--lep-danger, #c81e1e)",
                                      }}
                                    >
                                      ! Solapamiento ({enCelda.length} series)
                                    </div>
                                  )}

                                  {sobreCelda && enCelda.length > 0 && (
                                    <div
                                      className="rounded-[6px] border border-dashed px-2 py-1 text-center text-[10.5px] font-bold"
                                      style={{
                                        background: "var(--lep-danger-bg, #fef2f2)",
                                        borderColor: "var(--lep-danger-border, #f5c2c2)",
                                        color: "var(--lep-danger, #c81e1e)",
                                      }}
                                    >
                                      Se apilará con solapamiento
                                    </div>
                                  )}

                                  {(() => {
                                    // Filtro estricto (equipoId/grupo/estado) oculta series ajenas;
                                    // filtro por categoría mantiene atenuadas las de "cancha compartida".
                                    const visibles = enCelda.filter((s) => coincideFiltroEstricto(s));
                                    const ocultas = enCelda.length - visibles.length;
                                    if (visibles.length === 0) {
                                      return (
                                        <div
                                          className="flex min-h-[96px] flex-col items-center justify-center rounded-[9px] text-center text-[11px] font-semibold"
                                          style={{ color: "var(--lep-text-soft, #8592a6)" }}
                                        >
                                          <span>Libre</span>
                                          {ocultas > 0 && (
                                            <span className="mt-0.5 text-[10px] font-medium">
                                              {ocultas} oculta{ocultas === 1 ? "" : "s"} por filtro
                                            </span>
                                          )}
                                        </div>
                                      );
                                    }
                                    return visibles.map((s) => {
                                      const atenuada = !coincideFiltroCategoria(s);
                                      const tieneConflicto =
                                        (conflictosMap.get(s.id)?.length ?? 0) > 0 &&
                                        s.estadoConflicto !== "EXCEPCION_CONFIRMADA";
                                      return (
                                        <SerieCard
                                          key={s.id}
                                          serie={s}
                                          seleccionada={serieSelIdEfectiva === s.id}
                                          atenuada={atenuada}
                                          tieneConflicto={tieneConflicto}
                                          arrastrando={drag.arrastrandoId === s.id}
                                          soloLectura={soloLectura}
                                          dragHandleProps={
                                            !atenuada
                                              ? drag.obtenerPropsArrastre(s.id)
                                              : undefined
                                          }
                                          onClick={() => setSerieSelId(s.id)}
                                        />
                                      );
                                    });
                                  })()}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Panel inferior acoplable: Tabla en vivo */}
              {mostrarTablaViva && tablaViva && (
                <StandingsTable
                  compact
                  titulo={tablaViva.titulo}
                  filas={tablaViva.filas}
                  corteTop={tablaViva.corteTop}
                  edicionId={edicionId}
                  categoriaId={tablaViva.categoriaId}
                  grupo={tablaViva.grupo}
                />
              )}
            </div>

            {/* MatchDrawer unificado (5B y 5D) */}
            {serieSeleccionada && !serieMoviendoToque && (
              <MatchDrawer
                serie={serieSeleccionada}
                todasLasSeries={seriesOficiales}
                conflictos={conflictosMap.get(serieSeleccionada.id) ?? []}
                bloques={bloques}
                canchas={canchas}
                categorias={categorias}
                nominaPorEquipo={nominaPorEquipo}
                nominaGlobal={nominaGlobal}
                usuario={usuario}
                soloLectura={soloLectura}
                onIniciarReubicacion={(s) => setSerieMoviendoToque(s)}
                onCerrar={() => {
                  setSerieSelId(null);
                  setAutoConflictoAbierto(false);
                }}
                onActualizado={refrescar}
                onJugadorExpressCreado={refrescar}
              />
            )}
          </div>
        </>
      )}

      {/* Barra fija inferior durante modo Tap-to-Move */}
      {serieMoviendoToque && (
        <div
          className="fixed inset-x-0 bottom-0 z-[72] flex flex-col gap-2 px-4 py-3.5 text-white shadow-[0_-8px_24px_rgba(9,21,48,0.28)] sm:flex-row sm:items-center sm:justify-between sm:px-6"
          style={{ background: "var(--lep-navy, #0f2147)" }}
        >
          <div className="min-w-0">
            <div
              className="text-[10.5px] font-extrabold uppercase tracking-[0.06em]"
              style={{ color: "var(--lep-lime, #c4f200)" }}
            >
              Moviendo serie completa (3 duelos)
            </div>
            <div className="truncate text-[14px] font-extrabold">
              {serieMoviendoToque.local?.nombre ?? "—"} vs{" "}
              {serieMoviendoToque.visitante?.nombre ?? "—"} · (
              {serieMoviendoToque.categoriaNombre} · Grp{" "}
              {serieMoviendoToque.grupo ?? "A"})
            </div>
            <div className="text-[11.5px] text-[#cbd5e1]">
              Toca la celda destino arriba (libre u ocupada) · incluye Deshacer
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSerieMoviendoToque(null)}
            className="h-10 w-full cursor-pointer rounded-[8px] border border-white/25 bg-white px-5 text-[12.5px] font-extrabold sm:h-9 sm:w-auto"
            style={{ color: "var(--lep-navy, #0f2147)" }}
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Modal Configurar horarios y canchas */}
      <ModalConfigurarHorarios
        abierto={modalHorarios}
        configInicial={null}
        fechaInicioEdicion={fechaInicioEdicion}
        fechaFinEdicion={fechaFinEdicion}
        canchasSedeDefault={canchasSedeDefault}
        seriesAUbicar={seriesOficiales.length}
        hayResultadosCargados={hayResultadosCargados}
        guardando={generandoGrilla}
        onCerrar={() => setModalHorarios(false)}
        onConfirmar={(cfg) => void handleConfirmarHorarios(cfg)}
      />
    </div>
  );
}
