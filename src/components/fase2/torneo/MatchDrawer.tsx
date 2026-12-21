"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { IconoAlerta, IconoCerrar } from "@/components/admin/Iconos";
import { useToast } from "@/components/admin/ToastProvider";
import { CategoryChip, StatusBadge } from "@/components/admin/ui";
import { useUnsavedChanges } from "@/components/admin/UnsavedChangesProvider";
import { rutaHistorial } from "@/lib/admin/rutas";
import {
  ejecutarAsignarSerie,
  ejecutarDesasignarSerie,
  ejecutarGuardarDuelo,
} from "./adaptador";
import {
  QuickRegisterPlayerModal,
  type CategoriaOption,
} from "./QuickRegisterPlayerModal";
import type {
  BloqueHorarioOverlay,
  ConflictoCelda,
  DueloSerie,
  JugadorNomina,
  SerieTorneo,
  SetMarcador,
} from "./tipos";
import {
  evaluarImpactoCascada,
  formatearMarcadorSets,
  obtenerJugadoresUsadosEnOtrosDuelos,
  resumirSerie,
  validarMarcadorUI,
  type NodoCascadaAfectado,
} from "./utilidades";

export interface MatchDrawerProps {
  serie: SerieTorneo | null;
  /** Todas las series vigentes (usado para detectar conflictos y cascada 5D). */
  todasLasSeries: SerieTorneo[];
  conflictos: ConflictoCelda[];
  bloques: BloqueHorarioOverlay[];
  canchas: string[];
  categorias: CategoriaOption[];
  /** Nómina aprobada + pendiente (se filtran solo APROBADOS en el selector). */
  nominaPorEquipo: Record<number, JugadorNomina[]>;
  /** Lista global de jugadores conocidos en la parada para validar colisiones. */
  nominaGlobal: JugadorNomina[];
  usuario: string;
  soloLectura?: boolean;
  /** En 5B activa modo Tap-to-Move al pulsar "Reubicar en grilla". */
  onIniciarReubicacion?: (serie: SerieTorneo) => void;
  onCerrar: () => void;
  /** Se llama tras cualquier mutación exitosa (guardar duelo, mover, excepción, alta express). */
  onActualizado: () => void;
  /** Se llama cuando en 5D el usuario confirma una reapertura en cascada desde el Drawer. */
  onConfirmarCascada?: (params: {
    serie: SerieTorneo;
    duelo: DueloSerie;
    motivo: string;
  }) => Promise<void>;
  /** Se llama cuando se registra un jugador express para actualizar estado local inmediato. */
  onJugadorExpressCreado?: (jugador: JugadorNomina) => void;
}

interface EstadoDueloForm {
  s1L: string;
  s1V: string;
  s2L: string;
  s2V: string;
  stbL: string;
  stbV: string;
  esWO: boolean;
  ganadorWOId: number | null;
  localJ1: string;
  localJ2: string;
  visJ1: string;
  visJ2: string;
  motivoCorreccion: string;
  dirty: boolean;
  guardando: boolean;
  error: string | null;
  editandoAlineacion: boolean;
}

function inicializarDueloForm(d: DueloSerie): EstadoDueloForm {
  const s1 = d.sets[0];
  const s2 = d.sets[1];
  const stb = d.sets[2];
  return {
    s1L: s1 ? String(s1.local) : "",
    s1V: s1 ? String(s1.visitante) : "",
    s2L: s2 ? String(s2.local) : "",
    s2V: s2 ? String(s2.visitante) : "",
    stbL: stb ? String(stb.local) : "",
    stbV: stb ? String(stb.visitante) : "",
    esWO: d.situacion === "WO",
    ganadorWOId: d.situacion === "WO" ? d.ganadorId : null,
    localJ1: d.jugadoresLocalIds[0] ? String(d.jugadoresLocalIds[0]) : "",
    localJ2: d.jugadoresLocalIds[1] ? String(d.jugadoresLocalIds[1]) : "",
    visJ1: d.jugadoresVisitanteIds[0] ? String(d.jugadoresVisitanteIds[0]) : "",
    visJ2: d.jugadoresVisitanteIds[1] ? String(d.jugadoresVisitanteIds[1]) : "",
    motivoCorreccion: "",
    dirty: false,
    guardando: false,
    error: null,
    editandoAlineacion: false,
  };
}

function parseEnteroNoNeg(val: string): number | null {
  if (val.trim() === "") return null;
  const n = Number(val);
  if (!Number.isInteger(n) || n < 0) return null;
  return n;
}

function estaEmpatadoUnoAUno(f: EstadoDueloForm): boolean {
  const l1 = parseEnteroNoNeg(f.s1L);
  const v1 = parseEnteroNoNeg(f.s1V);
  const l2 = parseEnteroNoNeg(f.s2L);
  const v2 = parseEnteroNoNeg(f.s2V);
  if (l1 === null || v1 === null || l2 === null || v2 === null) return false;
  if (l1 === v1 || l2 === v2) return false;
  const g1 = l1 > v1 ? "L" : "V";
  const g2 = l2 > v2 ? "L" : "V";
  return g1 !== g2;
}

export function MatchDrawer(props: MatchDrawerProps) {
  if (!props.serie) return null;
  // Reset garantizado de todo el estado interno de inputs cuando cambia `serie.id` sin cerrarse.
  return <MatchDrawerInner key={props.serie.id} {...props} serie={props.serie} />;
}

function MatchDrawerInner({
  serie,
  todasLasSeries,
  conflictos,
  bloques,
  canchas,
  categorias,
  nominaPorEquipo,
  nominaGlobal,
  usuario,
  soloLectura = false,
  onIniciarReubicacion,
  onCerrar,
  onActualizado,
  onConfirmarCascada,
  onJugadorExpressCreado,
}: Omit<MatchDrawerProps, "serie"> & { serie: SerieTorneo }) {
  const toast = useToast();
  const { setHasUnsavedChanges, confirmIfDirty } = useUnsavedChanges();

  const [dueloForms, setDueloForms] = useState<Record<number, EstadoDueloForm>>(() =>
    Object.fromEntries(serie.duelos.map((d) => [d.orden, inicializarDueloForm(d)])),
  );
  const [dueloExpandido, setDueloExpandido] = useState<number>(() => {
    const pendiente = serie.duelos.find(
      (d) => d.situacion !== "JUGADO" && d.situacion !== "WO",
    );
    return pendiente?.orden ?? 1;
  });

  // Selectores de ubicación
  const fechasUnicas = useMemo(
    () => [...new Set(bloques.map((b) => b.fecha))].sort(),
    [bloques],
  );
  const [fechaSel, setFechaSel] = useState(serie.fecha ?? fechasUnicas[0] ?? "");
  const [bloqueSelId, setBloqueSelId] = useState<string>(
    serie.bloqueHorarioId !== null ? String(serie.bloqueHorarioId) : "",
  );
  const [canchaSel, setCanchaSel] = useState(serie.cancha ?? canchas[0] ?? "Cancha 1");
  const [moviendoUbicacion, setMoviendoUbicacion] = useState(false);

  // Diálogo de excepción de conflicto
  const [dialogoExcepcion, setDialogoExcepcion] = useState(false);
  const [guardandoExcepcion, setGuardandoExcepcion] = useState(false);

  // Modal rápido de jugador no inscrito
  const [quickModal, setQuickModal] = useState<{
    abierto: boolean;
    dueloOrden: number;
    lado: "LOCAL" | "VISITANTE";
    equipoId: number;
    equipoNombre: string;
  } | null>(null);

  // Modal de reapertura en cascada (5D)
  const [cascadaPend, setCascadaPend] = useState<{
    duelo: DueloSerie;
    nodosAfectados: NodoCascadaAfectado[];
  } | null>(null);
  const [reabriendoCascada, setReabriendoCascada] = useState(false);

  // Sincronizar dirty global y limpiar siempre al desmontar.
  const hayCambiosSinGuardar = useMemo(
    () => Object.values(dueloForms).some((f) => f.dirty),
    [dueloForms],
  );

  useEffect(() => {
    setHasUnsavedChanges(hayCambiosSinGuardar);
  }, [hayCambiosSinGuardar, setHasUnsavedChanges]);

  useEffect(() => {
    return () => {
      setHasUnsavedChanges(false);
    };
  }, [setHasUnsavedChanges]);

  // Eleva los toasts para que no tapen "Guardar D1/D2/D3" ni "Ver historial →" en el Drawer.
  // Si Tap-to-Move ya fijó un offset mayor (148px), lo respeta.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const prev = document.documentElement.style.getPropertyValue("--lep-toast-offset-bottom");
    const prevPx = parseInt(prev, 10) || 0;
    if (prevPx < 64) {
      document.documentElement.style.setProperty("--lep-toast-offset-bottom", "64px");
    }
    return () => {
      const actual = parseInt(
        document.documentElement.style.getPropertyValue("--lep-toast-offset-bottom"),
        10,
      ) || 0;
      if (actual <= 64) {
        document.documentElement.style.setProperty("--lep-toast-offset-bottom", "0px");
      }
    };
  }, []);

  // En >= xl el Drawer se acopla a la derecha (424px): desplaza los toasts a la izquierda del Drawer.
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const mq = window.matchMedia("(min-width: 1280px)");
    const aplicar = () => {
      document.documentElement.style.setProperty(
        "--lep-toast-offset-right",
        mq.matches ? "424px" : "0px",
      );
    };
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => {
      mq.removeEventListener("change", aplicar);
      document.documentElement.style.setProperty("--lep-toast-offset-right", "0px");
    };
  }, []);

  const bloquesDeFecha = useMemo(
    () => bloques.filter((b) => !fechaSel || b.fecha === fechaSel),
    [bloques, fechaSel],
  );

  const resumen = useMemo(() => resumirSerie(serie), [serie]);
  const localId = serie.local?.id ?? null;
  const visitanteId = serie.visitante?.id ?? null;
  const localNombre = serie.local?.nombre ?? "Por definir";
  const visitanteNombre = serie.visitante?.nombre ?? "Por definir";
  const equiposDefinidos =
    localId !== null &&
    visitanteId !== null &&
    !serie.local?.placeholder &&
    !serie.visitante?.placeholder;

  const aprobadosLocal = useMemo(
    () =>
      localId !== null
        ? (nominaPorEquipo[localId] ?? []).filter((j) => j.estado === "APROBADO")
        : [],
    [localId, nominaPorEquipo],
  );
  const aprobadosVis = useMemo(
    () =>
      visitanteId !== null
        ? (nominaPorEquipo[visitanteId] ?? []).filter((j) => j.estado === "APROBADO")
        : [],
    [visitanteId, nominaPorEquipo],
  );

  const subEtiqueta =
    serie.fase === "ELIMINATORIA"
      ? serie.etiquetaLlave ?? serie.ronda ?? "Llave"
      : `Grupo ${serie.grupo ?? "A"}`;

  function actualizarDuelo(orden: number, patch: Partial<EstadoDueloForm>) {
    setDueloForms((prev) => ({
      ...prev,
      [orden]: {
        ...prev[orden],
        ...patch,
        dirty: patch.dirty ?? true,
        error: patch.error === undefined ? null : patch.error,
      },
    }));
  }

  function intentarCerrar() {
    confirmIfDirty(() => {
      setHasUnsavedChanges(false);
      onCerrar();
    }, "Tienes cambios sin guardar en los marcadores de esta serie. ¿Descartarlos y cerrar?");
  }

  async function aplicarUbicacion(
    nuevoBloqueId: number,
    nuevaCancha: string,
  ) {
    const bloque = bloques.find((b) => b.id === nuevoBloqueId);
    if (!bloque) return;
    setMoviendoUbicacion(true);
    try {
      const choca = todasLasSeries.some(
        (o) =>
          o.esVigente &&
          o.id !== serie.id &&
          o.bloqueHorarioId === bloque.id &&
          ((o.cancha ?? "").toLowerCase() === nuevaCancha.toLowerCase() ||
            (localId !== null && (o.local?.id === localId || o.visitante?.id === localId)) ||
            (visitanteId !== null && (o.local?.id === visitanteId || o.visitante?.id === visitanteId))),
      );

      const res = await ejecutarAsignarSerie({
        edicionId: serie.edicionId,
        serie,
        bloqueHorarioId: bloque.id,
        fecha: bloque.fecha,
        horaInicio: bloque.horaInicio,
        horaFin: bloque.horaFin,
        cancha: nuevaCancha,
        hayConflicto: choca,
        usuario,
      });
      if (res.ok) {
        toast.ok(res.mensaje ?? "Ubicación actualizada.");
        onActualizado();
      } else {
        toast.error(res.mensaje ?? "No se pudo cambiar la ubicación.");
      }
    } finally {
      setMoviendoUbicacion(false);
    }
  }

  async function enviarASinUbicar() {
    setMoviendoUbicacion(true);
    try {
      const res = await ejecutarDesasignarSerie({
        edicionId: serie.edicionId,
        serie,
        usuario,
      });
      if (res.ok) {
        toast.ok(res.mensaje ?? 'Serie enviada a "Sin ubicar".');
        onActualizado();
      } else {
        toast.error(res.mensaje ?? "No se pudo retirar de la grilla.");
      }
    } finally {
      setMoviendoUbicacion(false);
    }
  }

  async function confirmarExcepcion(motivo: string) {
    if (!serie.bloqueHorarioId || !serie.cancha) return;
    setGuardandoExcepcion(true);
    try {
      const res = await ejecutarAsignarSerie({
        edicionId: serie.edicionId,
        serie,
        bloqueHorarioId: serie.bloqueHorarioId,
        fecha: serie.fecha ?? fechaSel,
        horaInicio: serie.horaInicio ?? "",
        horaFin: serie.horaFin ?? "",
        cancha: serie.cancha,
        hayConflicto: true,
        permitirExcepcion: true,
        motivo,
        usuario,
      });
      if (res.ok) {
        toast.ok("Excepción confirmada y registrada en historial.");
        setDialogoExcepcion(false);
        onActualizado();
      } else {
        toast.error(res.mensaje ?? "No se pudo confirmar la excepción.");
      }
    } finally {
      setGuardandoExcepcion(false);
    }
  }

  function calcularUsadosOtros(ordenActual: number): Map<number, number> {
    // Mezcla datos persistidos y borradores sin guardar del mismo Drawer para anti-repetición inmediata.
    const mapa = obtenerJugadoresUsadosEnOtrosDuelos(serie, ordenActual);
    for (const d of serie.duelos) {
      if (d.orden === ordenActual) continue;
      const f = dueloForms[d.orden];
      if (!f) continue;
      for (const raw of [f.localJ1, f.localJ2, f.visJ1, f.visJ2]) {
        const id = Number(raw);
        if (id > 0) mapa.set(id, d.orden);
      }
    }
    return mapa;
  }

  async function handleGuardarDuelo(d: DueloSerie) {
    if (!equiposDefinidos || localId === null || visitanteId === null) {
      actualizarDuelo(d.orden, {
        error: "Ambos equipos deben estar definidos antes de cargar resultados.",
        dirty: true,
      });
      return;
    }

    const f = dueloForms[d.orden];
    const esCorreccion = d.situacion === "JUGADO" || d.situacion === "WO";
    if (esCorreccion && !f.motivoCorreccion.trim()) {
      actualizarDuelo(d.orden, {
        error: "Indica el motivo de corrección antes de guardar.",
        dirty: true,
      });
      return;
    }

    let sets: SetMarcador[] = [];
    if (!f.esWO) {
      const l1 = parseEnteroNoNeg(f.s1L);
      const v1 = parseEnteroNoNeg(f.s1V);
      const l2 = parseEnteroNoNeg(f.s2L);
      const v2 = parseEnteroNoNeg(f.s2V);
      if (l1 === null || v1 === null || l2 === null || v2 === null) {
        actualizarDuelo(d.orden, {
          error: "Completa ambos juegos en Set 1 y Set 2.",
          dirty: true,
        });
        return;
      }
      sets = [
        { local: l1, visitante: v1 },
        { local: l2, visitante: v2 },
      ];
      if (estaEmpatadoUnoAUno(f)) {
        const l3 = parseEnteroNoNeg(f.stbL);
        const v3 = parseEnteroNoNeg(f.stbV);
        if (l3 === null || v3 === null) {
          actualizarDuelo(d.orden, {
            error: "Con sets 1–1 completa el super tie-break (a 10).",
            dirty: true,
          });
          return;
        }
        sets.push({ local: l3, visitante: v3 });
      }
    }

    const validacion = validarMarcadorUI({
      sets,
      esWO: f.esWO,
      ganadorWOId: f.ganadorWOId,
      localId,
      visitanteId,
    });
    if (!validacion.ok) {
      actualizarDuelo(d.orden, { error: validacion.error, dirty: true });
      return;
    }

    // Regla dura en 5D Eliminatorias: verificar impacto en cascada si cambia ganador de la serie.
    if (serie.fase === "ELIMINATORIA" && serie.estadoLlave === "OFICIAL") {
      const duelosSimulados = serie.duelos.map((x) =>
        x.orden === d.orden
          ? { ...x, situacion: validacion.situacion, ganadorId: validacion.ganadorId, sets }
          : x,
      );
      const resSim = resumirSerie({ ...serie, duelos: duelosSimulados });
      const impacto = evaluarImpactoCascada(
        todasLasSeries,
        serie.id,
        resSim.ganadorSerieId,
      );
      if (impacto.requiereCascada) {
        setCascadaPend({ duelo: d, nodosAfectados: impacto.nodosAfectados });
        return;
      }
    }

    const jLocal = [Number(f.localJ1), Number(f.localJ2)].filter((x) => x > 0);
    const jVis = [Number(f.visJ1), Number(f.visJ2)].filter((x) => x > 0);
    const sinAlineacion = !f.esWO && (jLocal.length < 2 || jVis.length < 2);

    actualizarDuelo(d.orden, { guardando: true, error: null, dirty: f.dirty });
    try {
      const res = await ejecutarGuardarDuelo({
        edicionId: serie.edicionId,
        serie,
        duelo: d,
        sets,
        wo: validacion.situacion === "WO",
        ganadorId: validacion.ganadorId,
        jugadoresLocalIds: jLocal,
        jugadoresVisitanteIds: jVis,
        motivo: esCorreccion ? f.motivoCorreccion.trim() : undefined,
        usuario,
      });

      if (!res.ok) {
        actualizarDuelo(d.orden, {
          guardando: false,
          error: res.mensaje ?? "No se pudo guardar el duelo.",
          dirty: true,
        });
        return;
      }

      const nextForms: Record<number, EstadoDueloForm> = {
        ...dueloForms,
        [d.orden]: {
          ...dueloForms[d.orden],
          guardando: false,
          dirty: false,
          error: null,
          motivoCorreccion: "",
          editandoAlineacion: false,
        },
      };
      setDueloForms(nextForms);
      if (!Object.values(nextForms).some((item) => item.dirty)) {
        setHasUnsavedChanges(false);
      }

      toast.ok(
        sinAlineacion
          ? `D${d.orden} guardado (Sin alineación).`
          : res.mensaje ?? `D${d.orden} guardado.`,
      );
      onActualizado();
    } catch {
      actualizarDuelo(d.orden, {
        guardando: false,
        error: "Error de conexión al guardar el duelo.",
        dirty: true,
      });
    }
  }

  function handleJugadorRegistrado(nuevo: JugadorNomina) {
    onJugadorExpressCreado?.(nuevo);
    if (quickModal) {
      const f = dueloForms[quickModal.dueloOrden];
      const patch: Partial<EstadoDueloForm> = { dirty: true };
      if (quickModal.lado === "LOCAL") {
        if (!f.localJ1) patch.localJ1 = String(nuevo.id);
        else patch.localJ2 = String(nuevo.id);
      } else {
        if (!f.visJ1) patch.visJ1 = String(nuevo.id);
        else patch.visJ2 = String(nuevo.id);
      }
      actualizarDuelo(quickModal.dueloOrden, patch);
      toast.ok(`${nuevo.nombre} registrado y seleccionado.`);
    }
    setQuickModal(null);
  }

  const duelo1RealId = serie.duelos[0]?.id ?? -1;
  const hrefHistorial =
    serie.fase === "ELIMINATORIA"
      ? rutaHistorial({
          edicion: serie.edicionId,
          cat: serie.categoriaId,
          ...(duelo1RealId > 0 ? { llaveId: duelo1RealId } : {}),
        })
      : rutaHistorial({
          edicion: serie.edicionId,
          cat: serie.categoriaId,
          ...(duelo1RealId > 0 ? { partidoId: duelo1RealId } : {}),
        });

  const tieneConflicto =
    conflictos.length > 0 && serie.estadoConflicto !== "EXCEPCION_CONFIRMADA";

  return (
    <>
      {/* Backdrop en tablet/móvil cuando el Drawer se superpone */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-40 bg-[#091530]/40 xl:hidden"
        onClick={intentarCerrar}
      />

      <aside
        role="dialog"
        aria-label={`Detalle de serie ${localNombre} vs ${visitanteNombre}`}
        className="fixed inset-0 z-50 flex flex-col border-l shadow-[-8px_0_24px_rgba(15,33,71,0.12)] md:left-auto md:w-[424px] xl:static xl:z-auto xl:h-full xl:w-[424px] xl:shrink-0 xl:shadow-[-6px_0_18px_rgba(15,33,71,0.06)]"
        style={{
          background: "var(--lep-surface, #ffffff)",
          borderLeftColor: "var(--lep-border-strong, #cbd5e1)",
        }}
      >
        {/* Cabecera */}
        <div
          className="flex shrink-0 items-start justify-between gap-3 border-b px-4 py-3"
          style={{ borderBottomColor: "var(--lep-border, #e2e8f0)" }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <CategoryChip>{serie.categoriaNombre}</CategoryChip>
              <span
                className="text-[11px] font-extrabold uppercase tracking-[0.04em]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                {subEtiqueta} · Serie (3 duelos)
              </span>
            </div>
            <h2
              className="mt-1 truncate text-[16px] font-extrabold"
              style={{ color: "var(--lep-navy, #0f2147)" }}
            >
              {localNombre} vs {visitanteNombre}
            </h2>
            <div
              className="lep-tabular mt-0.5 text-[11.5px]"
              style={{ color: "var(--lep-text-muted, #5b677c)" }}
            >
              Serie:{" "}
              <strong style={{ color: "var(--lep-navy, #0f2147)" }}>
                {resumen.marcadorTexto}
              </strong>
              {serie.fase === "ELIMINATORIA"
                ? " · Avanza al ganar 2 de 3"
                : ` · ${resumen.duelosJugados}/${resumen.duelosTotal} duelos`}
            </div>
          </div>

          <button
            type="button"
            onClick={intentarCerrar}
            aria-label="Cerrar panel de serie"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border"
            style={{
              background: "var(--lep-surface, #ffffff)",
              borderColor: "var(--lep-border, #e2e8f0)",
              color: "var(--lep-text-muted, #5b677c)",
            }}
          >
            <IconoCerrar size={16} />
          </button>
        </div>

        {/* Cuerpo scrollable */}
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
          {/* Tira condicional de conflicto */}
          {tieneConflicto && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border px-3 py-2 text-[11.5px] font-bold"
              style={{
                background: "var(--lep-danger-bg, #fef2f2)",
                borderColor: "var(--lep-danger-border, #f5c2c2)",
                color: "var(--lep-danger, #c81e1e)",
              }}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <IconoAlerta size={14} className="shrink-0" />
                <span className="break-words">{conflictos[0].detalle}</span>
              </div>
              {!soloLectura && (
                <button
                  type="button"
                  onClick={() => setDialogoExcepcion(true)}
                  className="h-7 cursor-pointer rounded-[6px] border bg-white px-2.5 text-[11px] font-extrabold whitespace-nowrap"
                  style={{
                    borderColor: "var(--lep-danger-border, #f5c2c2)",
                    color: "var(--lep-danger, #c81e1e)",
                  }}
                >
                  Confirmar excepción
                </button>
              )}
            </div>
          )}

          {serie.estadoConflicto === "EXCEPCION_CONFIRMADA" && (
            <div
              className="rounded-[9px] border px-3 py-2 text-[11.5px]"
              style={{
                background: "var(--lep-surface-muted, #f8fafc)",
                borderColor: "var(--lep-border-strong, #cbd5e1)",
                color: "var(--lep-navy, #0f2147)",
              }}
            >
              <strong>Excepción confirmada:</strong>{" "}
              {serie.excepcionMotivo ?? "Autorizada por Mesa Técnica."}
            </div>
          )}

          {/* Bloque Ubicación (serie completa: 3 duelos juntos) */}
          <section className="flex flex-col gap-2">
            <div
              className="text-[10.5px] font-extrabold uppercase tracking-[0.05em]"
              style={{ color: "var(--lep-text-muted, #5b677c)" }}
            >
              Ubicación (serie completa)
            </div>

            {soloLectura ? (
              <div
                className="rounded-[8px] border px-3 py-2 text-[12px] font-bold"
                style={{
                  background: "var(--lep-surface-muted, #f8fafc)",
                  borderColor: "var(--lep-border, #e2e8f0)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                {serie.bloqueHorarioId
                  ? `${serie.fecha ?? "—"} · ${serie.horaInicio ?? "—"} · ${serie.cancha ?? "—"}`
                  : "Sin ubicar"}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    aria-label="Fecha"
                    disabled={moviendoUbicacion || bloques.length === 0}
                    value={fechaSel}
                    onChange={(e) => {
                      const f = e.target.value;
                      setFechaSel(f);
                      const primero = bloques.find((b) => b.fecha === f);
                      if (primero) {
                        setBloqueSelId(String(primero.id));
                        void aplicarUbicacion(primero.id, canchaSel);
                      }
                    }}
                    className="h-9 rounded-[7px] border bg-white px-2 text-[11.5px] font-bold"
                    style={{
                      borderColor: "var(--lep-border-strong, #cbd5e1)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  >
                    {fechasUnicas.length === 0 && <option value="">Sin fechas</option>}
                    {fechasUnicas.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Bloque horario"
                    disabled={moviendoUbicacion || bloquesDeFecha.length === 0}
                    value={bloqueSelId}
                    onChange={(e) => {
                      setBloqueSelId(e.target.value);
                      const bId = Number(e.target.value);
                      if (bId) void aplicarUbicacion(bId, canchaSel);
                    }}
                    className="h-9 rounded-[7px] border bg-white px-2 text-[11.5px] font-bold"
                    style={{
                      borderColor: "var(--lep-border-strong, #cbd5e1)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  >
                    <option value="">Bloque…</option>
                    {bloquesDeFecha.map((b) => (
                      <option key={b.id} value={b.id}>
                        B{b.orden} ({b.horaInicio})
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Cancha"
                    disabled={moviendoUbicacion}
                    value={canchaSel}
                    onChange={(e) => {
                      setCanchaSel(e.target.value);
                      const bId = Number(bloqueSelId);
                      if (bId) void aplicarUbicacion(bId, e.target.value);
                    }}
                    className="h-9 rounded-[7px] border bg-white px-2 text-[11.5px] font-bold"
                    style={{
                      borderColor: "var(--lep-border-strong, #cbd5e1)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  >
                    {canchas.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-1.5">
                  {onIniciarReubicacion && (
                    <button
                      type="button"
                      disabled={moviendoUbicacion}
                      onClick={() => onIniciarReubicacion(serie)}
                      className="h-9 flex-1 cursor-pointer rounded-[7px] border px-2 text-[11.5px] font-bold sm:h-8"
                      style={{
                        background: "var(--lep-surface, #ffffff)",
                        borderColor: "var(--lep-border-strong, #cbd5e1)",
                        color: "var(--lep-navy, #0f2147)",
                      }}
                    >
                      Reubicar en grilla
                    </button>
                  )}
                  {serie.bloqueHorarioId !== null && (
                    <button
                      type="button"
                      disabled={moviendoUbicacion}
                      onClick={() => void enviarASinUbicar()}
                      className="h-9 flex-1 cursor-pointer rounded-[7px] border px-2 text-[11.5px] font-bold sm:h-8"
                      style={{
                        background: "var(--lep-surface, #ffffff)",
                        borderColor: "var(--lep-border-strong, #cbd5e1)",
                        color: "var(--lep-navy, #0f2147)",
                      }}
                    >
                      A &ldquo;Sin ubicar&rdquo;
                    </button>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Aviso < 6 aprobados */}
          {!soloLectura &&
            equiposDefinidos &&
            (aprobadosLocal.length < 6 || aprobadosVis.length < 6) && (
              <div
                className="rounded-[8px] border px-2.5 py-2 text-[11px] font-semibold"
                style={{
                  background: "var(--lep-surface-muted, #f8fafc)",
                  borderColor: "var(--lep-border, #e2e8f0)",
                  color: "var(--lep-text-muted, #5b677c)",
                }}
              >
                Nómina corta para 3 duelos únicos ({localNombre}:{" "}
                {aprobadosLocal.length} aprob. · {visitanteNombre}:{" "}
                {aprobadosVis.length} aprob.). Un jugador no puede repetir duelo.
              </div>
            )}

          {/* Duelos D1..D3 */}
          <div className="flex flex-col gap-2.5">
            {serie.duelos.map((d) => {
              const f = dueloForms[d.orden];
              if (!f) return null;
              const abierto = dueloExpandido === d.orden;
              const yaCargado = d.situacion === "JUGADO" || d.situacion === "WO";
              const stbHabilitado = !f.esWO && estaEmpatadoUnoAUno(f);
              const opcionalElim =
                serie.fase === "ELIMINATORIA" &&
                d.orden === 3 &&
                !yaCargado &&
                resumen.ganadorSerieId !== null;
              const usadosOtros = calcularUsadosOtros(d.orden);

              const nombreJug = (idStr: string, lista: JugadorNomina[]) =>
                lista.find((j) => String(j.id) === idStr)?.nombre ?? "";

              const resumenAlineacion = () => {
                const l = [
                  nombreJug(f.localJ1, aprobadosLocal),
                  nombreJug(f.localJ2, aprobadosLocal),
                ].filter(Boolean);
                const v = [
                  nombreJug(f.visJ1, aprobadosVis),
                  nombreJug(f.visJ2, aprobadosVis),
                ].filter(Boolean);
                if (l.length === 0 && v.length === 0) return "Sin pareja asignada aún";
                return `${l.join("/") || "—"} vs ${v.join("/") || "—"}`;
              };

              return (
                <section
                  key={d.id}
                  className="rounded-[10px] border px-3 py-2.5"
                  style={{
                    background: "var(--lep-surface, #ffffff)",
                    borderColor: abierto
                      ? "var(--lep-navy, #0f2147)"
                      : "var(--lep-border, #e2e8f0)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDueloExpandido(abierto ? 0 : d.orden)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                    >
                      <span
                        className="text-[11.5px] font-extrabold uppercase"
                        style={{ color: "var(--lep-navy, #0f2147)" }}
                      >
                        Duelo {d.orden}
                        {d.horaEstimada ? ` · ${d.horaEstimada}` : ""}
                      </span>
                      {d.sinAlineacion && (
                        <StatusBadge tono="neutro" className="text-[9.5px]">
                          Sin alineación
                        </StatusBadge>
                      )}
                    </button>

                    {!soloLectura && (
                      <button
                        type="button"
                        aria-pressed={f.esWO}
                        onClick={() => {
                          setDueloExpandido(d.orden);
                          actualizarDuelo(d.orden, {
                            esWO: !f.esWO,
                            ganadorWOId: !f.esWO ? localId : null,
                            dirty: true,
                          });
                        }}
                        className="h-6 cursor-pointer rounded-full border px-2 text-[10px] font-extrabold uppercase tracking-[0.04em]"
                        style={
                          f.esWO
                            ? {
                                background: "var(--lep-navy, #0f2147)",
                                borderColor: "var(--lep-navy, #0f2147)",
                                color: "var(--lep-lime, #c4f200)",
                              }
                            : {
                                background: "#eef2f6",
                                borderColor: "var(--lep-border, #e2e8f0)",
                                color: "var(--lep-text-muted, #5b677c)",
                              }
                        }
                      >
                        W.O.
                      </button>
                    )}
                    {soloLectura && yaCargado && (
                      <StatusBadge tono="neutro">
                        {d.situacion === "WO" ? "W.O." : "Jugado"}
                      </StatusBadge>
                    )}
                  </div>

                  {!abierto ? (
                    <button
                      type="button"
                      onClick={() => setDueloExpandido(d.orden)}
                      className="mt-1 w-full cursor-pointer text-left text-[11.5px]"
                      style={{ color: "var(--lep-text-muted, #5b677c)" }}
                    >
                      {yaCargado
                        ? `${formatearMarcadorSets(d)} · clic para ver o corregir`
                        : opcionalElim
                          ? "Opcional si se define 2–0 · clic para cargar"
                          : "Pendiente · clic para cargar pareja y marcador"}
                    </button>
                  ) : (
                    <div className="mt-2.5 flex flex-col gap-2.5">
                      {/* Alineación (siempre presente en 5B y 5D) */}
                      <div
                        className="flex flex-col gap-1.5 rounded-[8px] px-2.5 py-2"
                        style={{ background: "var(--lep-surface-muted, #f8fafc)" }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span
                            className="min-w-0 truncate"
                            style={{ color: "var(--lep-text-muted, #5b677c)" }}
                          >
                            {resumenAlineacion()}
                          </span>
                          {!soloLectura && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  actualizarDuelo(d.orden, {
                                    editandoAlineacion: !f.editandoAlineacion,
                                    dirty: f.dirty,
                                  })
                                }
                                className="cursor-pointer font-bold hover:underline"
                                style={{ color: "var(--lep-navy, #0f2147)" }}
                              >
                                {f.editandoAlineacion ? "Ocultar" : "Alineación"}
                              </button>
                              {equiposDefinidos && localId !== null && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setQuickModal({
                                      abierto: true,
                                      dueloOrden: d.orden,
                                      lado: "LOCAL",
                                      equipoId: localId,
                                      equipoNombre: localNombre,
                                    })
                                  }
                                  className="cursor-pointer font-extrabold hover:underline"
                                  style={{ color: "var(--lep-danger, #c81e1e)" }}
                                >
                                  ¿No inscrito? Registrar →
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {!soloLectura && f.editandoAlineacion && equiposDefinidos && (
                          <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between">
                                <span
                                  className="text-[10.5px] font-extrabold uppercase"
                                  style={{ color: "var(--lep-navy, #0f2147)" }}
                                >
                                  {localNombre}
                                </span>
                                {localId !== null && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setQuickModal({
                                        abierto: true,
                                        dueloOrden: d.orden,
                                        lado: "LOCAL",
                                        equipoId: localId,
                                        equipoNombre: localNombre,
                                      })
                                    }
                                    className="cursor-pointer text-[10.5px] font-bold hover:underline"
                                    style={{ color: "var(--lep-danger, #c81e1e)" }}
                                  >
                                    + Alta rápida
                                  </button>
                                )}
                              </div>
                              {(["localJ1", "localJ2"] as const).map((campo, idx) => (
                                <select
                                  key={campo}
                                  aria-label={`Local jugador ${idx + 1}`}
                                  value={f[campo]}
                                  onChange={(e) =>
                                    actualizarDuelo(d.orden, { [campo]: e.target.value })
                                  }
                                  className="h-9 rounded-[6px] border bg-white px-2 text-[11.5px]"
                                  style={{
                                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                                    color: "var(--lep-navy, #0f2147)",
                                  }}
                                >
                                  <option value="">Jugador {idx + 1}…</option>
                                  {aprobadosLocal.map((j) => {
                                    const enOtro = usadosOtros.get(j.id);
                                    const mismoDuelo =
                                      campo === "localJ1"
                                        ? f.localJ2 === String(j.id)
                                        : f.localJ1 === String(j.id);
                                    return (
                                      <option
                                        key={j.id}
                                        value={j.id}
                                        disabled={enOtro !== undefined || mismoDuelo}
                                      >
                                        {j.nombre}
                                        {enOtro !== undefined ? ` [En D${enOtro}]` : ""}
                                      </option>
                                    );
                                  })}
                                </select>
                              ))}
                            </div>

                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between">
                                <span
                                  className="text-[10.5px] font-extrabold uppercase"
                                  style={{ color: "var(--lep-navy, #0f2147)" }}
                                >
                                  {visitanteNombre}
                                </span>
                                {visitanteId !== null && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setQuickModal({
                                        abierto: true,
                                        dueloOrden: d.orden,
                                        lado: "VISITANTE",
                                        equipoId: visitanteId,
                                        equipoNombre: visitanteNombre,
                                      })
                                    }
                                    className="cursor-pointer text-[10.5px] font-bold hover:underline"
                                    style={{ color: "var(--lep-danger, #c81e1e)" }}
                                  >
                                    + Alta rápida
                                  </button>
                                )}
                              </div>
                              {(["visJ1", "visJ2"] as const).map((campo, idx) => (
                                <select
                                  key={campo}
                                  aria-label={`Visitante jugador ${idx + 1}`}
                                  value={f[campo]}
                                  onChange={(e) =>
                                    actualizarDuelo(d.orden, { [campo]: e.target.value })
                                  }
                                  className="h-9 rounded-[6px] border bg-white px-2 text-[11.5px]"
                                  style={{
                                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                                    color: "var(--lep-navy, #0f2147)",
                                  }}
                                >
                                  <option value="">Jugador {idx + 1}…</option>
                                  {aprobadosVis.map((j) => {
                                    const enOtro = usadosOtros.get(j.id);
                                    const mismoDuelo =
                                      campo === "visJ1"
                                        ? f.visJ2 === String(j.id)
                                        : f.visJ1 === String(j.id);
                                    return (
                                      <option
                                        key={j.id}
                                        value={j.id}
                                        disabled={enOtro !== undefined || mismoDuelo}
                                      >
                                        {j.nombre}
                                        {enOtro !== undefined ? ` [En D${enOtro}]` : ""}
                                      </option>
                                    );
                                  })}
                                </select>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Marcador: 2 <input type="number" min="0"> separados por set o radios W.O. */}
                      {f.esWO ? (
                        <fieldset className="flex flex-col gap-1.5 rounded-[8px] border px-3 py-2" style={{ borderColor: "var(--lep-border, #e2e8f0)" }}>
                          <legend
                            className="px-1 text-[10.5px] font-extrabold uppercase"
                            style={{ color: "var(--lep-text-muted, #5b677c)" }}
                          >
                            Ganador W.O. (2–0 en sets, 0 juegos)
                          </legend>
                          <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-bold" style={{ color: "var(--lep-navy, #0f2147)" }}>
                            <input
                              type="radio"
                              name={`wo-${serie.id}-d${d.orden}`}
                              disabled={soloLectura}
                              checked={f.ganadorWOId === localId}
                              onChange={() => actualizarDuelo(d.orden, { ganadorWOId: localId })}
                            />
                            {localNombre}
                          </label>
                          <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-bold" style={{ color: "var(--lep-navy, #0f2147)" }}>
                            <input
                              type="radio"
                              name={`wo-${serie.id}-d${d.orden}`}
                              disabled={soloLectura}
                              checked={f.ganadorWOId === visitanteId}
                              onChange={() => actualizarDuelo(d.orden, { ganadorWOId: visitanteId })}
                            />
                            {visitanteNombre}
                          </label>
                        </fieldset>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          <div className="flex flex-col gap-1">
                            <span
                              className="text-center text-[10px] font-extrabold uppercase"
                              style={{ color: "var(--lep-text-muted, #5b677c)" }}
                            >
                              Set 1
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                disabled={soloLectura}
                                aria-label={`Duelo ${d.orden} Set 1 Local`}
                                placeholder="0"
                                value={f.s1L}
                                onChange={(e) => actualizarDuelo(d.orden, { s1L: e.target.value })}
                                className="lep-tabular h-9 w-full rounded-[6px] border px-1 text-center text-[13px] font-bold disabled:bg-[#f8fafc]"
                                style={{
                                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                                  color: "var(--lep-navy, #0f2147)",
                                }}
                              />
                              <span className="text-[11px] font-bold text-[#8592a6]">-</span>
                              <input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                disabled={soloLectura}
                                aria-label={`Duelo ${d.orden} Set 1 Visitante`}
                                placeholder="0"
                                value={f.s1V}
                                onChange={(e) => actualizarDuelo(d.orden, { s1V: e.target.value })}
                                className="lep-tabular h-9 w-full rounded-[6px] border px-1 text-center text-[13px] font-bold disabled:bg-[#f8fafc]"
                                style={{
                                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                                  color: "var(--lep-navy, #0f2147)",
                                }}
                              />
                            </div>
                          </div>

                          <div className="flex flex-col gap-1">
                            <span
                              className="text-center text-[10px] font-extrabold uppercase"
                              style={{ color: "var(--lep-text-muted, #5b677c)" }}
                            >
                              Set 2
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                disabled={soloLectura}
                                aria-label={`Duelo ${d.orden} Set 2 Local`}
                                placeholder="0"
                                value={f.s2L}
                                onChange={(e) => actualizarDuelo(d.orden, { s2L: e.target.value })}
                                className="lep-tabular h-9 w-full rounded-[6px] border px-1 text-center text-[13px] font-bold disabled:bg-[#f8fafc]"
                                style={{
                                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                                  color: "var(--lep-navy, #0f2147)",
                                }}
                              />
                              <span className="text-[11px] font-bold text-[#8592a6]">-</span>
                              <input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                disabled={soloLectura}
                                aria-label={`Duelo ${d.orden} Set 2 Visitante`}
                                placeholder="0"
                                value={f.s2V}
                                onChange={(e) => actualizarDuelo(d.orden, { s2V: e.target.value })}
                                className="lep-tabular h-9 w-full rounded-[6px] border px-1 text-center text-[13px] font-bold disabled:bg-[#f8fafc]"
                                style={{
                                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                                  color: "var(--lep-navy, #0f2147)",
                                }}
                              />
                            </div>
                          </div>

                          <div className="flex flex-col gap-1">
                            <span
                              className="text-center text-[10px] font-extrabold uppercase"
                              style={{
                                color: stbHabilitado
                                  ? "var(--lep-navy, #0f2147)"
                                  : "var(--lep-text-soft, #8592a6)",
                              }}
                            >
                              STB (a 10)
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                disabled={soloLectura || !stbHabilitado}
                                aria-label={`Duelo ${d.orden} Super tie-break Local`}
                                placeholder="—"
                                value={stbHabilitado ? f.stbL : ""}
                                onChange={(e) => actualizarDuelo(d.orden, { stbL: e.target.value })}
                                className="lep-tabular h-9 w-full rounded-[6px] border px-1 text-center text-[13px] font-bold disabled:bg-[#f8fafc] disabled:text-[#8592a6]"
                                style={{
                                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                                  color: "var(--lep-navy, #0f2147)",
                                }}
                              />
                              <span className="text-[11px] font-bold text-[#8592a6]">-</span>
                              <input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                disabled={soloLectura || !stbHabilitado}
                                aria-label={`Duelo ${d.orden} Super tie-break Visitante`}
                                placeholder="—"
                                value={stbHabilitado ? f.stbV : ""}
                                onChange={(e) => actualizarDuelo(d.orden, { stbV: e.target.value })}
                                className="lep-tabular h-9 w-full rounded-[6px] border px-1 text-center text-[13px] font-bold disabled:bg-[#f8fafc] disabled:text-[#8592a6]"
                                style={{
                                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                                  color: "var(--lep-navy, #0f2147)",
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Modo corrección inline */}
                      {!soloLectura && yaCargado && (
                        <div className="flex flex-col gap-1">
                          <span
                            className="text-[11px]"
                            style={{ color: "var(--lep-text-muted, #5b677c)" }}
                          >
                            Ant: <strong>{formatearMarcadorSets(d)}</strong>
                          </span>
                          <input
                            type="text"
                            value={f.motivoCorreccion}
                            onChange={(e) =>
                              actualizarDuelo(d.orden, { motivoCorreccion: e.target.value })
                            }
                            placeholder="Motivo de corrección (obligatorio)…"
                            className="h-9 rounded-[7px] border px-2.5 text-[12px] outline-none"
                            style={{
                              borderColor: "var(--lep-border-strong, #cbd5e1)",
                              color: "var(--lep-text, #0f172a)",
                            }}
                          />
                        </div>
                      )}

                      {f.error && (
                        <p
                          role="alert"
                          className="text-[11.5px] font-bold"
                          style={{ color: "var(--lep-danger, #c81e1e)" }}
                        >
                          {f.error}
                        </p>
                      )}

                      {!soloLectura && (
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[10.5px]"
                            style={{ color: "var(--lep-text-soft, #8592a6)" }}
                          >
                            {f.esWO
                              ? "Alineación opcional en W.O."
                              : "Alineación recomendada (no bloquea)"}
                          </span>
                          <button
                            type="button"
                            disabled={
                              f.guardando ||
                              (yaCargado && !f.motivoCorreccion.trim())
                            }
                            onClick={() => void handleGuardarDuelo(d)}
                            className="h-9 cursor-pointer rounded-[8px] px-3.5 text-[11.5px] font-extrabold uppercase tracking-[0.03em] disabled:cursor-not-allowed disabled:opacity-50 sm:h-8"
                            style={{
                              background: f.dirty || !yaCargado
                                ? "var(--lep-lime, #c4f200)"
                                : "var(--lep-surface, #ffffff)",
                              color: "var(--lep-navy, #0f2147)",
                              border:
                                f.dirty || !yaCargado
                                  ? "1px solid var(--lep-lime, #c4f200)"
                                  : "1px solid var(--lep-border-strong, #cbd5e1)",
                            }}
                          >
                            {f.guardando ? "Guardando…" : `Guardar D${d.orden}`}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>

        {/* Pie del Drawer */}
        <div
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-[12px] font-bold"
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderTopColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <Link
            href={hrefHistorial}
            className="hover:underline"
            style={{ color: "var(--lep-navy, #0f2147)" }}
          >
            {serie.fase === "ELIMINATORIA"
              ? "Ver historial de esta llave →"
              : "Ver historial de este partido →"}
          </Link>

          {serie.fase === "ELIMINATORIA" &&
            serie.estadoLlave === "OFICIAL" &&
            !soloLectura &&
            onConfirmarCascada &&
            serie.duelos[0] && (
              <button
                type="button"
                onClick={() => {
                  const afectados: NodoCascadaAfectado[] = [];
                  let cursorId = serie.siguienteSerieId;
                  const visitados = new Set<string>([serie.id]);
                  while (cursorId && !visitados.has(cursorId)) {
                    visitados.add(cursorId);
                    const nodo = todasLasSeries.find((s) => s.id === cursorId && s.esVigente);
                    if (!nodo) break;
                    const resNodo = resumirSerie(nodo);
                    afectados.push({
                      serieId: nodo.id,
                      etiqueta: nodo.etiquetaLlave ?? nodo.id,
                      tieneResultado: resNodo.duelosJugados > 0,
                      resumen: resNodo.marcadorTexto,
                    });
                    cursorId = nodo.siguienteSerieId;
                  }
                  setCascadaPend({
                    duelo: serie.duelos[0],
                    nodosAfectados: afectados,
                  });
                }}
                className="cursor-pointer rounded-[6px] border px-2.5 py-1 text-[11.5px] font-bold hover:bg-white"
                style={{
                  borderColor: "var(--lep-danger-border, #f5c2c2)",
                  color: "var(--lep-danger, #c81e1e)",
                }}
              >
                Reabrir llave (v{serie.versionLlave + 1})…
              </button>
            )}
        </div>
      </aside>

      {/* ConfirmDialog · Excepción de conflicto */}
      <ConfirmDialog
        abierto={dialogoExcepcion}
        variante="motivo"
        riesgo
        titulo="Confirmar excepción de conflicto"
        descripcion="Esta serie quedará autorizada con solapamiento o choque de equipo en la grilla y se registrará un ticket inmutable."
        etiquetaMotivo="Motivo de la excepción (obligatorio)"
        placeholderMotivo="ej. Acuerdo entre capitanes por retraso de lluvia…"
        textoConfirmar="Confirmar excepción"
        cargando={guardandoExcepcion}
        onCancelar={() => setDialogoExcepcion(false)}
        onConfirmar={(motivo) => void confirmarExcepcion(motivo)}
      />

      {/* ConfirmDialog · Reapertura en cascada (5D) */}
      <ConfirmDialog
        abierto={cascadaPend !== null}
        variante="cascada"
        titulo={
          (cascadaPend?.nodosAfectados.length ?? 0) > 0
            ? "Este cambio altera un ganador con rondas siguientes ya jugadas"
            : `Reabrir llave en versión v${serie.versionLlave + 1}`
        }
        descripcion={
          (cascadaPend?.nodosAfectados.length ?? 0) > 0 ? (
            <>
              Al modificar el resultado de <strong>{subEtiqueta}</strong>, estas llaves descendientes dejarán de ser válidas y se archivarán sin perder datos:
            </>
          ) : (
            <>
              Se archivará la versión vigente <strong>v{serie.versionLlave}</strong> de <strong>{subEtiqueta}</strong> sin perder datos y se creará una versión <strong>v{serie.versionLlave + 1}</strong> en borrador.
            </>
          )
        }
        nodosAfectados={
          cascadaPend?.nodosAfectados.map(
            (n) => `${n.etiqueta} (${n.resumen})`,
          ) ?? []
        }
        etiquetaMotivo="Motivo de reapertura (obligatorio)"
        placeholderMotivo="ej. Error al cargar marcador de Duelo 3…"
        cargando={reabriendoCascada}
        onCancelar={() => setCascadaPend(null)}
        onConfirmar={async (motivo) => {
          if (!cascadaPend || !onConfirmarCascada) {
            setCascadaPend(null);
            return;
          }
          setReabriendoCascada(true);
          try {
            await onConfirmarCascada({
              serie,
              duelo: cascadaPend.duelo,
              motivo,
            });
            setHasUnsavedChanges(false);
            setCascadaPend(null);
          } finally {
            setReabriendoCascada(false);
          }
        }}
      />

      {/* QuickRegisterPlayerModal embebido */}
      {quickModal && (
        <QuickRegisterPlayerModal
          abierto={quickModal.abierto}
          edicionId={serie.edicionId}
          equipoId={quickModal.equipoId}
          equipoNombre={quickModal.equipoNombre}
          categoriaSerieId={serie.categoriaId}
          categoriaSerieNombre={serie.categoriaNombre}
          categorias={categorias}
          nominaExistente={nominaGlobal}
          usuario={usuario}
          onCerrar={() => setQuickModal(null)}
          onRegistrado={handleJugadorRegistrado}
        />
      )}
    </>
  );
}
