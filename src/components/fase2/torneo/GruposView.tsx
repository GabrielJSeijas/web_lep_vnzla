"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { IconoAlerta, IconoCheck, IconoGrip } from "@/components/admin/Iconos";
import { useToast } from "@/components/admin/ToastProvider";
import { CategoryChip, StatusBadge } from "@/components/admin/ui";
import { rutaGrilla, rutaHistorial } from "@/lib/admin/rutas";
import type { EstadoLlave, SituacionEdicion, TableroFase2 } from "@/lib/fase2/tipos";
import {
  actualizarOverlayParada,
  ejecutarDescartarGruposBloque,
  ejecutarGenerarGruposBloque,
  ejecutarPublicarGruposBloque,
  leerOverlayParada,
  overlayVacio,
} from "./adaptador";
import { ModalGenerarGrupos } from "./ModalGenerarGrupos";
import { TorneoTabs } from "./TorneoTabs";
import type {
  ConfigGrupoCategoria,
  EstadoGruposCategoriaOverlay,
  GrupoBorrador,
  OverlayParada,
  SerieTorneo,
} from "./tipos";
import { useArrastreSerie } from "./useArrastreSerie";
import {
  generarCrucesSubgrupo,
  gruposTienenErrorParaPublicar,
  validarIntercambioCruceMismaJornada,
} from "./utilidades";

export interface GruposViewProps {
  edicionId: number;
  edicionNombre: string;
  situacionEdicion: SituacionEdicion;
  usuario: string;
  rol: "ADMIN" | "MESA_TECNICA";
  soloLectura: boolean;
  bloqueadoPreTorneo: boolean;
  categorias: { id: number; nombre: string; codigo: string }[];
  tableros: TableroFase2[];
}

export function GruposView({
  edicionId,
  situacionEdicion,
  usuario,
  soloLectura,
  bloqueadoPreTorneo,
  categorias,
  tableros,
}: GruposViewProps) {
  const router = useRouter();
  const toast = useToast();

  const [overlay, setOverlay] = useState<OverlayParada>(() => overlayVacio(edicionId));
  const [hidratado, setHidratado] = useState(false);
  const [modalGenerar, setModalGenerar] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [descartando, setDescartando] = useState(false);
  const [dialogoDescartar, setDialogoDescartar] = useState(false);
  const [catActivaId, setCatActivaId] = useState<number>(categorias[0]?.id ?? 0);
  const [menuMoverEquipoId, setMenuMoverEquipoId] = useState<number | null>(null);
  const [ajusteManual, setAjusteManual] = useState(false);
  const [seleccionSwapCruce, setSeleccionSwapCruce] = useState<{
    serieId: string;
    lado: "LOCAL" | "VISITANTE";
    jornada: number;
  } | null>(null);
  const [esMovil, setEsMovil] = useState(false);

  useEffect(() => {
    setOverlay(leerOverlayParada(edicionId));
    setHidratado(true);
  }, [edicionId]);

  useEffect(() => {
    function evaluar() {
      setEsMovil(window.innerWidth < 640);
    }
    evaluar();
    window.addEventListener("resize", evaluar);
    return () => window.removeEventListener("resize", evaluar);
  }, []);

  const tablerosPorCat = useMemo(
    () => new Map(tableros.map((t) => [t.categoria.id, t])),
    [tableros],
  );

  // Construye vista unificada por categoría combinando datos reales BD + overlay por edicionId
  const estadoPorCategoria = useMemo(() => {
    const mapa = new Map<
      number,
      {
        catId: number;
        catNombre: string;
        equipos: { id: number; nombre: string }[];
        estado: EstadoLlave | null;
        grupos: GrupoBorrador[];
        series: SerieTorneo[];
        numJornadas: number;
      }
    >();

    const descartadasSet = new Set(overlay.categoriasDescartadas);

    for (const cat of categorias) {
      const tablero = tablerosPorCat.get(cat.id);
      const equipos = tablero?.equipos ?? [];
      const partidosGrp = (tablero?.partidos ?? []).filter(
        (p) => p.fase === "GRUPOS" && p.esVigente,
      );
      const ovCat = overlay.gruposPorCategoria[cat.id];
      const fueDescartada = descartadasSet.has(cat.id);

      if (ovCat && ovCat.grupos.length > 0) {
        const estadoBD: EstadoLlave | null = partidosGrp.some((p) => p.estadoLlave === "OFICIAL")
          ? "OFICIAL"
          : partidosGrp.some((p) => p.estadoLlave === "BORRADOR")
            ? "BORRADOR"
            : null;
        mapa.set(cat.id, {
          catId: cat.id,
          catNombre: cat.nombre,
          equipos,
          estado: estadoBD ?? ovCat.estadoBorrador,
          grupos: ovCat.grupos,
          series: ovCat.seriesDraft,
          numJornadas: ovCat.numJornadas,
        });
      } else if (partidosGrp.length > 0 && !(fueDescartada && partidosGrp.every((p) => p.estadoLlave === "BORRADOR"))) {
        const estadoBD: EstadoLlave = partidosGrp.some((p) => p.estadoLlave === "OFICIAL")
          ? "OFICIAL"
          : "BORRADOR";
        const seriesBD: SerieTorneo[] = partidosGrp.map((p) => ({
          id: `grp-${cat.id}-p${p.id}`,
          edicionId,
          categoriaId: cat.id,
          categoriaNombre: cat.nombre,
          fase: "GRUPOS",
          grupo: "A", // TODO(back): leer Equipo.grupo cuando exista la migración.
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
          bloqueHorarioId: p.bloqueHorarioId,
          fecha: p.fecha ? new Date(p.fecha).toISOString().slice(0, 10) : null,
          horaInicio: p.hora,
          horaFin: null,
          cancha: p.cancha,
          duelos: [
            {
              id: p.id,
              orden: 1,
              horaEstimada: p.hora,
              situacion: p.situacion,
              ganadorId: p.ganadorId,
              sets: p.sets,
              jugadoresLocalIds: [],
              jugadoresVisitanteIds: [],
            },
          ],
          estadoConflicto: "NINGUNO",
        }));
        const maxJ = partidosGrp.reduce((m, p) => Math.max(m, p.jornada), 1);
        mapa.set(cat.id, {
          catId: cat.id,
          catNombre: cat.nombre,
          equipos,
          estado: estadoBD,
          grupos: [{ letra: "A", equipoIds: equipos.map((e) => e.id), desactualizado: false }],
          series: seriesBD,
          numJornadas: maxJ,
        });
      } else {
        mapa.set(cat.id, {
          catId: cat.id,
          catNombre: cat.nombre,
          equipos,
          estado: null,
          grupos: [],
          series: [],
          numJornadas: 1,
        });
      }
    }

    return mapa;
  }, [categorias, edicionId, overlay.categoriasDescartadas, overlay.gruposPorCategoria, tablerosPorCat]);

  const categoriasConGrupos = useMemo(
    () => [...estadoPorCategoria.values()].filter((c) => c.estado !== null),
    [estadoPorCategoria],
  );
  const hayBorrador = categoriasConGrupos.some((c) => c.estado === "BORRADOR");
  const esOficial = categoriasConGrupos.length > 0 && !hayBorrador;
  const sinGrupos = categoriasConGrupos.length === 0;

  // Asegura categoría activa válida al pasar de Estado A -> C
  const catActiva =
    estadoPorCategoria.get(catActivaId)?.estado !== null
      ? estadoPorCategoria.get(catActivaId)
      : categoriasConGrupos[0] ?? estadoPorCategoria.get(catActivaId);

  const errorGlobalPublicar = useMemo(() => {
    for (const c of categoriasConGrupos) {
      if (c.estado !== "BORRADOR") continue;
      const err = gruposTienenErrorParaPublicar(c.grupos);
      if (err) return `${c.catNombre}: ${err}`;
    }
    return null;
  }, [categoriasConGrupos]);

  const editableBorrador = hayBorrador && !soloLectura;

  // Eleva los toasts por encima de la barra fija inferior de 5A en BORRADOR.
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (editableBorrador) {
      document.documentElement.style.setProperty("--lep-toast-offset-bottom", "84px");
    } else {
      document.documentElement.style.setProperty("--lep-toast-offset-bottom", "0px");
    }
    return () => {
      document.documentElement.style.setProperty("--lep-toast-offset-bottom", "0px");
    };
  }, [editableBorrador]);

  const drag = useArrastreSerie({
    deshabilitado: !editableBorrador || esMovil,
  });

  function actualizarEstadoCategoria(
    catId: number,
    updater: (prev: EstadoGruposCategoriaOverlay) => EstadoGruposCategoriaOverlay,
    ticketMensaje: string,
  ) {
    const actual = estadoPorCategoria.get(catId);
    if (!actual) return;
    const base: EstadoGruposCategoriaOverlay = overlay.gruposPorCategoria[catId] ?? {
      grupos: actual.grupos,
      numJornadas: actual.numJornadas,
      estadoBorrador: "BORRADOR",
      seriesDraft: actual.series,
      ultimaModificacion: new Date().toISOString(),
    };
    const siguiente = updater(base);
    const nextOv = actualizarOverlayParada(edicionId, (prev) => ({
      ...prev,
      gruposPorCategoria: {
        ...prev.gruposPorCategoria,
        [catId]: { ...siguiente, ultimaModificacion: new Date().toISOString() },
      },
      tickets: [
        {
          id: `ov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          edicionId,
          categoriaId: catId,
          serieId: null,
          tipo: "CREACION_CRUCE",
          mensaje: ticketMensaje,
          motivo: "Ajuste en BORRADOR (5A)",
          creadoEn: new Date().toISOString(),
          usuario,
        },
        ...prev.tickets,
      ],
    }));
    setOverlay(nextOv);
  }

  function ejecutarSwapEquipos(catId: number, equipoAId: number, equipoBId: number) {
    if (equipoAId === equipoBId) return;
    const actual = estadoPorCategoria.get(catId);
    if (!actual) return;
    const nombrePorId = new Map(actual.equipos.map((e) => [e.id, e.nombre]));

    actualizarEstadoCategoria(
      catId,
      (prev) => {
        const nuevosGrupos = prev.grupos.map((gr) => ({
          ...gr,
          equipoIds: gr.equipoIds.map((id) =>
            id === equipoAId ? equipoBId : id === equipoBId ? equipoAId : id,
          ),
        }));
        const nuevasSeries = prev.seriesDraft.map((s) => {
          const cambiar = (eq: SerieTorneo["local"]) => {
            if (!eq) return null;
            if (eq.id === equipoAId) {
              return { id: equipoBId, nombre: nombrePorId.get(equipoBId) ?? eq.nombre };
            }
            if (eq.id === equipoBId) {
              return { id: equipoAId, nombre: nombrePorId.get(equipoAId) ?? eq.nombre };
            }
            return eq;
          };
          return { ...s, local: cambiar(s.local), visitante: cambiar(s.visitante) };
        });
        return { ...prev, grupos: nuevosGrupos, seriesDraft: nuevasSeries };
      },
      `Swap realizado: ${nombrePorId.get(equipoAId) ?? equipoAId} ↔ ${nombrePorId.get(equipoBId) ?? equipoBId}.`,
    );
    setMenuMoverEquipoId(null);
    toast.ok("Equipos intercambiados y cruces actualizados (ticket registrado).");
  }

  function ejecutarTrasladoLibre(catId: number, equipoId: number, grupoDestino: string) {
    const actual = estadoPorCategoria.get(catId);
    if (!actual) return;
    const origen = actual.grupos.find((gr) => gr.equipoIds.includes(equipoId));
    if (!origen || origen.letra === grupoDestino) return;
    const nombreEq = actual.equipos.find((e) => e.id === equipoId)?.nombre ?? `Equipo ${equipoId}`;

    actualizarEstadoCategoria(
      catId,
      (prev) => {
        const nuevosGrupos = prev.grupos.map((gr) => {
          if (gr.letra === origen.letra) {
            return {
              ...gr,
              equipoIds: gr.equipoIds.filter((id) => id !== equipoId),
              desactualizado: true,
            };
          }
          if (gr.letra === grupoDestino) {
            return {
              ...gr,
              equipoIds: [...gr.equipoIds, equipoId],
              desactualizado: true,
            };
          }
          return gr;
        });
        return { ...prev, grupos: nuevosGrupos };
      },
      `Traslado libre: ${nombreEq} de Grupo ${origen.letra} → Grupo ${grupoDestino}.`,
    );
    setMenuMoverEquipoId(null);
    toast.ok(
      `${nombreEq} movido al Grupo ${grupoDestino}. Recalcula los grupos afectados antes de publicar.`,
    );
  }

  function recalcularGruposAfectados(catId: number) {
    const actual = estadoPorCategoria.get(catId);
    if (!actual) return;
    const nombrePorId = new Map(actual.equipos.map((e) => [e.id, e.nombre]));
    const afectados = actual.grupos.filter((gr) => gr.desactualizado);
    if (afectados.length === 0) return;

    const letrasAfectadas = new Set(afectados.map((g) => g.letra));

    actualizarEstadoCategoria(
      catId,
      (prev) => {
        // Conserva intactas las series de los grupos NO afectados.
        const conservadas = prev.seriesDraft.filter(
          (s) => !s.grupo || !letrasAfectadas.has(s.grupo),
        );
        const nuevas: SerieTorneo[] = [];
        for (const gr of afectados) {
          if (gr.equipoIds.length < 2) continue;
          const { cruces } = generarCrucesSubgrupo(gr.equipoIds, prev.numJornadas);
          for (const c of cruces) {
            const serieId = `draft-${edicionId}-${catId}-${gr.letra}-j${c.jornada}-${c.localId}-${c.visitanteId}`;
            nuevas.push({
              id: serieId,
              edicionId,
              categoriaId: catId,
              categoriaNombre: actual.catNombre,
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
              local: {
                id: c.localId,
                nombre: nombrePorId.get(c.localId) ?? `Equipo ${c.localId}`,
              },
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
                id: -(Math.abs(catId * 10000 + c.jornada * 1000 + c.localId * 10 + orden)),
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
        return {
          ...prev,
          grupos: prev.grupos.map((gr) =>
            letrasAfectadas.has(gr.letra) ? { ...gr, desactualizado: false } : gr,
          ),
          seriesDraft: [...conservadas, ...nuevas].sort(
            (a, b) =>
              a.jornada - b.jornada ||
              (a.grupo ?? "").localeCompare(b.grupo ?? ""),
          ),
        };
      },
      `Recálculo parcial de cruces en grupos ${[...letrasAfectadas].join(", ")} (${actual.catNombre}).`,
    );
    toast.ok(
      `Cruces recalculados solo para Grupo ${[...letrasAfectadas].join(" y ")}.`,
    );
  }

  function clickSwapCruce(serie: SerieTorneo, lado: "LOCAL" | "VISITANTE") {
    if (!ajusteManual || !catActiva) return;
    if (!seleccionSwapCruce) {
      setSeleccionSwapCruce({ serieId: serie.id, lado, jornada: serie.jornada });
      return;
    }
    if (
      seleccionSwapCruce.serieId === serie.id &&
      seleccionSwapCruce.lado === lado
    ) {
      setSeleccionSwapCruce(null);
      return;
    }
    const res = validarIntercambioCruceMismaJornada(
      catActiva.series,
      seleccionSwapCruce.serieId,
      seleccionSwapCruce.lado,
      serie.id,
      lado,
    );
    setSeleccionSwapCruce(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    actualizarEstadoCategoria(
      catActiva.catId,
      (prev) => ({ ...prev, seriesDraft: res.series }),
      `Ajuste manual de cruce en Jornada ${serie.jornada} (${catActiva.catNombre}).`,
    );
    toast.ok("Cruce intercambiado dentro de la misma jornada.");
  }

  async function handleConfirmarGenerar(configs: ConfigGrupoCategoria[]) {
    setGenerando(true);
    try {
      const equiposPorCategoria: Record<number, { id: number; nombre: string }[]> = {};
      for (const c of categorias) {
        equiposPorCategoria[c.id] = tablerosPorCat.get(c.id)?.equipos ?? [];
      }
      const res = await ejecutarGenerarGruposBloque({
        edicionId,
        configuraciones: configs,
        equiposPorCategoria,
        usuario,
      });
      setOverlay(leerOverlayParada(edicionId));
      setModalGenerar(false);
      if (res.ok) {
        const primera = configs.find((x) => x.incluir && x.equiposAprobados >= 2);
        if (primera) setCatActivaId(primera.categoriaId);
        toast.ok(res.mensaje ?? "Borradores generados.");
        router.refresh();
      } else {
        toast.error(res.mensaje ?? "No se pudieron generar los grupos.");
      }
    } finally {
      setGenerando(false);
    }
  }

  async function handlePublicarBloque() {
    if (errorGlobalPublicar) return;
    setPublicando(true);
    try {
      const ids = categoriasConGrupos
        .filter((c) => c.estado === "BORRADOR")
        .map((c) => c.catId);
      const res = await ejecutarPublicarGruposBloque({
        edicionId,
        categoriaIds: ids,
        usuario,
      });
      setOverlay(leerOverlayParada(edicionId));
      if (res.ok) {
        toast.ok(res.mensaje ?? "Grupos publicados oficialmente.");
        router.refresh();
      } else {
        toast.error(res.mensaje ?? "No se pudo publicar el borrador.");
      }
    } finally {
      setPublicando(false);
    }
  }

  async function handleDescartarBloque(motivo: string) {
    setDescartando(true);
    try {
      const ids = categoriasConGrupos
        .filter((c) => c.estado === "BORRADOR")
        .map((c) => c.catId);
      const res = await ejecutarDescartarGruposBloque({
        edicionId,
        categoriaIds: ids,
        motivo,
        usuario,
      });
      setOverlay(leerOverlayParada(edicionId));
      setDialogoDescartar(false);
      if (res.ok) {
        toast.ok(res.mensaje ?? "Borrador descartado.");
        router.refresh();
      } else {
        toast.error(res.mensaje ?? "No se pudo descartar el borrador.");
      }
    } finally {
      setDescartando(false);
    }
  }

  const hayAlertaEnTab = categoriasConGrupos.some(
    (c) => c.estado === "BORRADOR" && gruposTienenErrorParaPublicar(c.grupos) !== null,
  );

  // Agrupa series de la categoría activa por jornada y grupo
  const seriesAgrupadas = useMemo(() => {
    if (!catActiva) return [];
    const mapa = new Map<string, { jornada: number; grupo: string; series: SerieTorneo[] }>();
    for (const s of catActiva.series) {
      const grp = s.grupo ?? "A";
      const k = `j${s.jornada}-g${grp}`;
      const actual = mapa.get(k) ?? { jornada: s.jornada, grupo: grp, series: [] };
      actual.series.push(s);
      mapa.set(k, actual);
    }
    return [...mapa.values()].sort(
      (a, b) => a.jornada - b.jornada || a.grupo.localeCompare(b.grupo),
    );
  }, [catActiva]);

  const nombreEquipo = (catId: number, eqId: number) =>
    estadoPorCategoria.get(catId)?.equipos.find((e) => e.id === eqId)?.nombre ??
    `Equipo ${eqId}`;

  const gruposDesactualizadosCat =
    catActiva?.grupos.filter((gr) => gr.desactualizado) ?? [];

  if (!hidratado) {
    return (
      <div className="flex flex-1 flex-col">
        <TorneoTabs activa="grupos" edicionId={edicionId} />
        <div className="p-6">
          <div className="h-56 animate-pulse rounded-[14px] bg-[#e2e8f0]" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <TorneoTabs
        activa="grupos"
        edicionId={edicionId}
        categoriaId={catActiva?.catId}
        alertas={{ grupos: hayAlertaEnTab }}
      />

      {/* Estado A: Sin grupos generados */}
      {sinGrupos && (
        <div className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-10 sm:px-8">
          <div
            className="flex w-full max-w-[540px] flex-col items-center gap-3 rounded-[16px] border px-6 py-8 text-center sm:px-9"
            style={{
              background: "var(--lep-surface, #ffffff)",
              borderColor: "var(--lep-border, #e2e8f0)",
            }}
          >
            <div
              className="flex h-12 w-12 items-center justify-center rounded-[12px] border text-[20px] font-extrabold"
              style={{
                background: "var(--lep-surface-muted, #f8fafc)",
                borderColor: "var(--lep-border, #e2e8f0)",
                color: "var(--lep-navy, #0f2147)",
              }}
            >
              ⊞
            </div>
            <h1
              className="text-[20px] font-extrabold"
              style={{ color: "var(--lep-navy, #0f2147)" }}
            >
              Aún no se han generado los grupos
            </h1>
            <p
              className="max-w-[400px] text-[13.5px] leading-relaxed"
              style={{ color: "var(--lep-text-muted, #5b677c)" }}
            >
              Configura subgrupos y jornadas de toda la parada en un solo paso.
              Cada serie genera automáticamente 3 partidos (D1, D2, D3).
            </p>

            {soloLectura ? (
              <p
                className="mt-1 text-[12px] font-bold"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Parada en solo lectura para Mesa Técnica ({situacionEdicion}).
              </p>
            ) : bloqueadoPreTorneo ? (
              <p
                className="mt-1 rounded-[8px] border px-3 py-2 text-[12px] font-semibold"
                style={{
                  background: "var(--lep-surface-muted, #f8fafc)",
                  borderColor: "var(--lep-border, #e2e8f0)",
                  color: "var(--lep-text-muted, #5b677c)",
                }}
              >
                Esta parada aún está en Pre-torneo. Solo un Administrador puede iniciar la fase y habilitar la generación de grupos.
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setModalGenerar(true)}
                className="mt-2 h-11 cursor-pointer rounded-[9px] px-7 text-[13px] font-extrabold uppercase tracking-[0.03em]"
                style={{
                  background: "var(--lep-lime, #c4f200)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                Generar grupos
              </button>
            )}
          </div>

          <section className="w-full max-w-[860px] text-center">
            <h2
              className="mb-3 text-[11.5px] font-extrabold uppercase tracking-[0.06em]"
              style={{ color: "var(--lep-text-muted, #5b677c)" }}
            >
              Categorías habilitadas en esta parada
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {categorias.map((c) => {
                const info = estadoPorCategoria.get(c.id);
                const aprob = info?.equipos.length ?? 0;
                const omitir = aprob < 2;
                return (
                  <div
                    key={c.id}
                    className="flex flex-col gap-1.5 rounded-[12px] border p-4 text-left"
                    style={{
                      background: omitir
                        ? "#fffafa"
                        : "var(--lep-surface, #ffffff)",
                      borderColor: omitir
                        ? "var(--lep-danger-border, #f5c2c2)"
                        : "var(--lep-border, #e2e8f0)",
                    }}
                  >
                    <div
                      className="text-[15px] font-extrabold"
                      style={{ color: "var(--lep-navy, #0f2147)" }}
                    >
                      {c.nombre}
                    </div>
                    <div
                      className="lep-tabular text-[13px] font-semibold"
                      style={{ color: "var(--lep-text-muted, #5b677c)" }}
                    >
                      {aprob} equipo{aprob === 1 ? "" : "s"} aprob.
                    </div>
                    <div
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.03em]"
                      style={{
                        color: omitir
                          ? "var(--lep-danger, #c81e1e)"
                          : "var(--lep-navy, #0f2147)",
                      }}
                    >
                      {omitir ? (
                        "Mín. 2 (se omite)"
                      ) : (
                        <>
                          <IconoCheck size={13} /> Lista
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Estado C (BORRADOR) y Estado D (OFICIAL) */}
      {!sinGrupos && catActiva && (
        <>
          {/* Franja de estado OFICIAL */}
          {esOficial && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 sm:px-6"
              style={{
                background: "var(--lep-surface-muted, #f8fafc)",
                borderBottomColor: "var(--lep-border, #e2e8f0)",
              }}
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusBadge tono="activo">Oficial</StatusBadge>
                <span
                  className="text-[12.5px] font-semibold"
                  style={{ color: "var(--lep-navy, #0f2147)" }}
                >
                  Grupos publicados en modo solo lectura.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[12px] font-extrabold">
                <Link
                  href={rutaGrilla({ edicion: edicionId, cat: catActiva.catId })}
                  className="rounded-[8px] px-3 py-1.5 uppercase tracking-[0.02em]"
                  style={{
                    background: "var(--lep-lime, #c4f200)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  Ir a Grilla (5B) →
                </Link>
                <Link
                  href={rutaHistorial({ edicion: edicionId, cat: catActiva.catId })}
                  className="hover:underline"
                  style={{ color: "var(--lep-navy, #0f2147)" }}
                >
                  Ver en Historial →
                </Link>
              </div>
            </div>
          )}

          {/* Barra de píldoras de categoría */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 sm:px-6"
            style={{
              background: "var(--lep-surface-muted, #f8fafc)",
              borderBottomColor: "var(--lep-border, #e2e8f0)",
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {categorias.map((c) => {
                const info = estadoPorCategoria.get(c.id);
                const omitida = !info || info.estado === null;
                const activa = catActiva.catId === c.id;
                const tieneAlerta =
                  info?.estado === "BORRADOR" &&
                  gruposTienenErrorParaPublicar(info.grupos) !== null;

                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={omitida}
                    onClick={() => {
                      setCatActivaId(c.id);
                      setMenuMoverEquipoId(null);
                      setSeleccionSwapCruce(null);
                    }}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold whitespace-nowrap disabled:cursor-default ${
                      omitida ? "opacity-65" : ""
                    }`}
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
                            color: omitida
                              ? "var(--lep-text-muted, #5b677c)"
                              : "var(--lep-navy, #0f2147)",
                          }
                    }
                  >
                    <span>
                      {c.nombre}
                      {omitida ? " (omitida)" : ""}
                    </span>
                    {tieneAlerta && (
                      <span
                        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-black text-white"
                        style={{ background: "var(--lep-danger, #c81e1e)" }}
                      >
                        !
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {hayBorrador && (
              <div className="flex items-center gap-2 text-[11.5px]">
                <StatusBadge tono="borrador">Borrador</StatusBadge>
                <span
                  className="hidden sm:inline"
                  style={{ color: "var(--lep-text-muted, #5b677c)" }}
                >
                  Cada movimiento registra ticket automático en Historial
                </span>
              </div>
            )}
          </div>

          {/* Franja de traslado libre / recálculo parcial */}
          {editableBorrador && gruposDesactualizadosCat.length > 0 && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-[12px] font-bold sm:px-6"
              style={{
                background: "var(--lep-danger-bg, #fef2f2)",
                borderBottomColor: "var(--lep-danger-border, #f5c2c2)",
                color: "var(--lep-danger, #c81e1e)",
              }}
            >
              <span className="flex items-center gap-1.5">
                <IconoAlerta size={15} className="shrink-0" />
                Traslado libre detectado en {catActiva.catNombre}:{" "}
                {gruposDesactualizadosCat
                  .map((g) => `Grupo ${g.letra} (${g.equipoIds.length} eq.)`)
                  .join(" y ")}{" "}
                tienen cruces desactualizados.
              </span>
              <button
                type="button"
                onClick={() => recalcularGruposAfectados(catActiva.catId)}
                className="h-8 cursor-pointer rounded-[7px] border bg-white px-3 text-[11.5px] font-extrabold"
                style={{
                  borderColor: "var(--lep-danger-border, #f5c2c2)",
                  color: "var(--lep-danger, #c81e1e)",
                }}
              >
                Recalcular cruces de grupos afectados
              </button>
            </div>
          )}

          {/* Área de trabajo 2 columnas (desktop) / apilada (móvil) */}
          <div className="grid flex-1 grid-cols-1 gap-4 p-4 sm:p-6 lg:grid-cols-[1.05fr_1fr]">
            {/* Columna izquierda: Grupos */}
            <div className="flex flex-col gap-3">
              {catActiva.grupos.map((gr) => {
                const impar = gr.equipoIds.length % 2 === 1;
                const insuf = gr.equipoIds.length < 2;
                const warn = gr.desactualizado || insuf;
                const sobreGrupo = drag.estaSobre(`grupo:${gr.letra}`);

                return (
                  <section
                    key={gr.letra}
                    {...drag.obtenerPropsDestino(`grupo:${gr.letra}`, (payload) => {
                      if (!payload.startsWith("eq:")) return;
                      const eqId = Number(payload.slice(3));
                      if (eqId) ejecutarTrasladoLibre(catActiva.catId, eqId, gr.letra);
                    })}
                    className={`overflow-hidden rounded-[12px] border transition-colors ${
                      sobreGrupo ? "ring-2 ring-[#0f2147]" : ""
                    }`}
                    style={{
                      background: "var(--lep-surface, #ffffff)",
                      borderColor: warn
                        ? "var(--lep-danger-border, #f5c2c2)"
                        : "var(--lep-border, #e2e8f0)",
                    }}
                  >
                    <div
                      className="flex items-center justify-between gap-2 border-b px-3.5 py-2.5"
                      style={{
                        background: warn
                          ? "var(--lep-danger-bg, #fef2f2)"
                          : "var(--lep-surface-muted, #f8fafc)",
                        borderBottomColor: warn
                          ? "var(--lep-danger-border, #f5c2c2)"
                          : "var(--lep-border, #e2e8f0)",
                      }}
                    >
                      <h3
                        className="text-[12px] font-extrabold uppercase tracking-[0.04em]"
                        style={{
                          color: warn
                            ? "var(--lep-danger, #c81e1e)"
                            : "var(--lep-navy, #0f2147)",
                        }}
                      >
                        Grupo {gr.letra} · {gr.equipoIds.length} equipo
                        {gr.equipoIds.length === 1 ? "" : "s"}
                        {impar ? " (impar)" : ""}
                      </h3>
                      {(insuf || gr.desactualizado || impar) && (
                        <span
                          className="text-[11px] font-bold"
                          style={{
                            color: warn
                              ? "var(--lep-danger, #c81e1e)"
                              : "var(--lep-text-muted, #5b677c)",
                          }}
                        >
                          {insuf
                            ? "Mínimo 2 equipos"
                            : gr.desactualizado
                              ? "Cruces desactualizados"
                              : "Habrá descanso"}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col">
                      {gr.equipoIds.map((eqId) => {
                        const eqNombre = nombreEquipo(catActiva.catId, eqId);
                        const handleProps =
                          editableBorrador && !esMovil
                            ? drag.obtenerPropsArrastre(`eq:${eqId}`)
                            : undefined;
                        const menuAbierto = menuMoverEquipoId === eqId;
                        const otrosGrupos = catActiva.grupos.filter(
                          (x) => x.letra !== gr.letra,
                        );
                        const otrosEquipos = catActiva.grupos.flatMap((g) =>
                          g.equipoIds
                            .filter((id) => id !== eqId)
                            .map((id) => ({
                              id,
                              nombre: nombreEquipo(catActiva.catId, id),
                              letra: g.letra,
                            })),
                        );

                        return (
                          <div
                            key={eqId}
                            {...drag.obtenerPropsDestino(`eq-target:${eqId}`, (payload) => {
                              if (!payload.startsWith("eq:")) return;
                              const origenId = Number(payload.slice(3));
                              if (origenId && origenId !== eqId) {
                                ejecutarSwapEquipos(catActiva.catId, origenId, eqId);
                              }
                            })}
                            className={`relative flex items-center justify-between gap-2 border-b px-3.5 py-2 text-[12.5px] last:border-b-0 ${
                              drag.estaSobre(`eq-target:${eqId}`)
                                ? "bg-[#f1f5f9] ring-1 ring-inset ring-[#0f2147]"
                                : ""
                            }`}
                            style={{ borderBottomColor: "var(--lep-border, #e2e8f0)" }}
                          >
                            <div
                              className="flex min-w-0 items-center gap-2 font-bold"
                              style={{ color: "var(--lep-navy, #0f2147)" }}
                            >
                              {handleProps && (
                                <span
                                  role="button"
                                  tabIndex={-1}
                                  data-drag-handle="true"
                                  aria-label={`Arrastrar ${eqNombre}`}
                                  className="hidden cursor-grab touch-none items-center rounded p-0.5 hover:bg-[#f1f5f9] active:cursor-grabbing sm:inline-flex"
                                  style={{ color: "var(--lep-text-soft, #8592a6)" }}
                                  {...handleProps}
                                >
                                  <IconoGrip size={14} />
                                </span>
                              )}
                              <span className="truncate">{eqNombre}</span>
                            </div>

                            {editableBorrador && catActiva.grupos.length > 1 && (
                              <div className="relative shrink-0">
                                <button
                                  type="button"
                                  aria-expanded={menuAbierto}
                                  onClick={() =>
                                    setMenuMoverEquipoId(menuAbierto ? null : eqId)
                                  }
                                  className="h-8 cursor-pointer rounded-[6px] border bg-white px-2.5 text-[11px] font-bold sm:h-7"
                                  style={{
                                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                                    color: "var(--lep-navy, #0f2147)",
                                  }}
                                >
                                  Mover ▾
                                </button>

                                {menuAbierto && (
                                  <>
                                    <div
                                      className="fixed inset-0 z-30"
                                      onClick={() => setMenuMoverEquipoId(null)}
                                    />
                                    <div
                                      className="absolute right-0 top-[calc(100%+4px)] z-40 w-[230px] overflow-hidden rounded-[10px] border p-1.5 shadow-[0_14px_30px_rgba(9,21,48,0.18)]"
                                      style={{
                                        background: "var(--lep-surface, #ffffff)",
                                        borderColor: "var(--lep-border-strong, #cbd5e1)",
                                      }}
                                    >
                                      <div
                                        className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em]"
                                        style={{ color: "var(--lep-text-muted, #5b677c)" }}
                                      >
                                        Traslado libre (cambia tamaño)
                                      </div>
                                      {otrosGrupos.map((og) => (
                                        <button
                                          key={og.letra}
                                          type="button"
                                          onClick={() =>
                                            ejecutarTrasladoLibre(
                                              catActiva.catId,
                                              eqId,
                                              og.letra,
                                            )
                                          }
                                          className="flex w-full cursor-pointer items-center rounded-[6px] px-2 py-1.5 text-left text-[12px] font-bold hover:bg-[#f1f5f9]"
                                          style={{ color: "var(--lep-navy, #0f2147)" }}
                                        >
                                          Mover al Grupo {og.letra}
                                        </button>
                                      ))}

                                      {otrosEquipos.length > 0 && (
                                        <>
                                          <div
                                            className="my-1 border-t px-2 pt-1.5 text-[10px] font-extrabold uppercase tracking-[0.05em]"
                                            style={{
                                              borderTopColor: "var(--lep-border, #e2e8f0)",
                                              color: "var(--lep-text-muted, #5b677c)",
                                            }}
                                          >
                                            Intercambiar (Swap)
                                          </div>
                                          <div className="max-h-[160px] overflow-y-auto">
                                            {otrosEquipos
                                              .filter((oe) => oe.letra !== gr.letra)
                                              .map((oe) => (
                                                <button
                                                  key={oe.id}
                                                  type="button"
                                                  onClick={() =>
                                                    ejecutarSwapEquipos(
                                                      catActiva.catId,
                                                      eqId,
                                                      oe.id,
                                                    )
                                                  }
                                                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left text-[12px] font-semibold hover:bg-[#f1f5f9]"
                                                  style={{
                                                    color: "var(--lep-navy, #0f2147)",
                                                  }}
                                                >
                                                  <span className="truncate">
                                                    {oe.nombre}
                                                  </span>
                                                  <span
                                                    className="shrink-0 text-[10.5px]"
                                                    style={{
                                                      color: "var(--lep-text-muted, #5b677c)",
                                                    }}
                                                  >
                                                    G.{oe.letra}
                                                  </span>
                                                </button>
                                              ))}
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              {editableBorrador && esMovil && (
                <p
                  className="text-center text-[11px]"
                  style={{ color: "var(--lep-text-muted, #5b677c)" }}
                >
                  En móvil se mueve únicamente con <strong>Mover ▾</strong> (sin drag accidental).
                </p>
              )}
            </div>

            {/* Columna derecha: Cruces / series */}
            <section
              className="flex flex-col overflow-hidden rounded-[12px] border"
              style={{
                background: "var(--lep-surface, #ffffff)",
                borderColor: "var(--lep-border, #e2e8f0)",
              }}
            >
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2.5"
                style={{
                  background: "var(--lep-surface-muted, #f8fafc)",
                  borderBottomColor: "var(--lep-border, #e2e8f0)",
                }}
              >
                <h3
                  className="text-[12px] font-extrabold uppercase tracking-[0.04em]"
                  style={{ color: "var(--lep-navy, #0f2147)" }}
                >
                  Cruces / series · {catActiva.catNombre} (3 partidos c/u)
                </h3>

                {editableBorrador && (
                  <label
                    className="flex cursor-pointer items-center gap-2 text-[11.5px] font-bold"
                    style={{ color: "var(--lep-text-muted, #5b677c)" }}
                  >
                    <input
                      type="checkbox"
                      checked={ajusteManual}
                      onChange={(e) => {
                        setAjusteManual(e.target.checked);
                        setSeleccionSwapCruce(null);
                      }}
                      className="h-4 w-4 accent-[#0f2147]"
                    />
                    Ajustar cruces manualmente
                  </label>
                )}
              </div>

              {ajusteManual && editableBorrador && (
                <div
                  className="border-b px-3.5 py-2 text-[11.5px] font-semibold"
                  style={{
                    background: "#f1f5f9",
                    borderBottomColor: "var(--lep-border, #e2e8f0)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  {seleccionSwapCruce
                    ? `Ahora selecciona otro equipo de la Jornada ${seleccionSwapCruce.jornada} para intercambiar.`
                    : "Haz clic en dos equipos de la misma jornada para intercambiarlos entre series."}
                </div>
              )}

              <div className="flex flex-1 flex-col overflow-y-auto">
                {seriesAgrupadas.length === 0 ? (
                  <p
                    className="p-4 text-[12.5px]"
                    style={{ color: "var(--lep-text-muted, #5b677c)" }}
                  >
                    No hay cruces generados aún para esta categoría.
                  </p>
                ) : (
                  seriesAgrupadas.map((bloque) => {
                    const grupoObj = catActiva.grupos.find(
                      (g) => g.letra === bloque.grupo,
                    );
                    const enCancha = new Set<number>();
                    for (const s of bloque.series) {
                      if (s.local) enCancha.add(s.local.id);
                      if (s.visitante) enCancha.add(s.visitante.id);
                    }
                    const descansan = (grupoObj?.equipoIds ?? []).filter(
                      (id) => !enCancha.has(id),
                    );

                    return (
                      <div
                        key={`j${bloque.jornada}-g${bloque.grupo}`}
                        className="border-b px-3.5 py-3 last:border-b-0"
                        style={{ borderBottomColor: "var(--lep-border, #e2e8f0)" }}
                      >
                        <div
                          className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.05em]"
                          style={{ color: "var(--lep-text-muted, #5b677c)" }}
                        >
                          Jornada {bloque.jornada} · Grupo {bloque.grupo}
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {bloque.series.map((s) => {
                            const selL =
                              seleccionSwapCruce?.serieId === s.id &&
                              seleccionSwapCruce.lado === "LOCAL";
                            const selV =
                              seleccionSwapCruce?.serieId === s.id &&
                              seleccionSwapCruce.lado === "VISITANTE";

                            return (
                              <div
                                key={s.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-[7px] border px-2.5 py-1.5 text-[12px] font-bold"
                                style={{
                                  background: "var(--lep-surface-muted, #f8fafc)",
                                  borderColor: "var(--lep-border, #e2e8f0)",
                                  color: "var(--lep-navy, #0f2147)",
                                }}
                              >
                                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                  {ajusteManual && editableBorrador ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => clickSwapCruce(s, "LOCAL")}
                                        className="cursor-pointer rounded px-1.5 py-0.5 text-[12px] font-bold"
                                        style={
                                          selL
                                            ? {
                                                background: "var(--lep-navy, #0f2147)",
                                                color: "var(--lep-lime, #c4f200)",
                                              }
                                            : {
                                                background: "#ffffff",
                                                border: "1px solid var(--lep-border-strong, #cbd5e1)",
                                              }
                                        }
                                      >
                                        {s.local?.nombre ?? "—"}
                                      </button>
                                      <span style={{ color: "var(--lep-text-muted, #5b677c)" }}>
                                        vs
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => clickSwapCruce(s, "VISITANTE")}
                                        className="cursor-pointer rounded px-1.5 py-0.5 text-[12px] font-bold"
                                        style={
                                          selV
                                            ? {
                                                background: "var(--lep-navy, #0f2147)",
                                                color: "var(--lep-lime, #c4f200)",
                                              }
                                            : {
                                                background: "#ffffff",
                                                border: "1px solid var(--lep-border-strong, #cbd5e1)",
                                              }
                                        }
                                      >
                                        {s.visitante?.nombre ?? "—"}
                                      </button>
                                    </>
                                  ) : (
                                    <span>
                                      {s.local?.nombre ?? "—"} vs{" "}
                                      {s.visitante?.nombre ?? "—"}
                                    </span>
                                  )}
                                </div>
                                <CategoryChip className="px-1.5 py-0 text-[10.5px]">
                                  3 duelos
                                </CategoryChip>
                              </div>
                            );
                          })}
                        </div>
                        {descansan.length > 0 && (
                          <div
                            className="mt-1.5 text-[11.5px]"
                            style={{ color: "var(--lep-text-muted, #5b677c)" }}
                          >
                            Descansa:{" "}
                            {descansan
                              .map((id) => nombreEquipo(catActiva.catId, id))
                              .join(", ")}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* Barra inferior fija en BORRADOR (en bloque para toda la parada) */}
          {editableBorrador && (
            <div
              className="sticky bottom-0 z-20 flex flex-col gap-2.5 border-t-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              style={{
                background: "var(--lep-surface, #ffffff)",
                borderTopColor: "var(--lep-border, #e2e8f0)",
              }}
            >
              <div
                className="text-[12px] font-bold"
                style={{
                  color: errorGlobalPublicar
                    ? "var(--lep-danger, #c81e1e)"
                    : "var(--lep-text-muted, #5b677c)",
                }}
              >
                {errorGlobalPublicar
                  ? `Publicación bloqueada: ${errorGlobalPublicar}`
                  : `Publicación en bloque: ${categoriasConGrupos.filter((c) => c.estado === "BORRADOR").length} categoría(s) listas.`}
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  disabled={descartando || publicando}
                  onClick={() => setDialogoDescartar(true)}
                  className="h-10 cursor-pointer rounded-[8px] border px-4 text-[11.5px] font-extrabold uppercase tracking-[0.03em] disabled:opacity-50"
                  style={{
                    background: "var(--lep-surface, #ffffff)",
                    borderColor: "var(--lep-danger-border, #f5c2c2)",
                    color: "var(--lep-danger, #c81e1e)",
                  }}
                >
                  Descartar borrador…
                </button>
                <button
                  type="button"
                  disabled={Boolean(errorGlobalPublicar) || publicando || descartando}
                  onClick={() => void handlePublicarBloque()}
                  className="h-11 cursor-pointer rounded-[8px] px-5 text-[12px] font-extrabold uppercase tracking-[0.03em] disabled:cursor-not-allowed sm:h-10"
                  style={
                    errorGlobalPublicar
                      ? {
                          background: "#e2e8f0",
                          border: "1px solid #cbd5e1",
                          color: "#64748b",
                        }
                      : {
                          background: "var(--lep-lime, #c4f200)",
                          border: "1px solid var(--lep-lime, #c4f200)",
                          color: "var(--lep-navy, #0f2147)",
                        }
                  }
                >
                  {publicando ? "Publicando…" : "Publicar grupos"}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Estado B */}
      <ModalGenerarGrupos
        abierto={modalGenerar}
        categorias={categorias.map((c) => ({
          id: c.id,
          nombre: c.nombre,
          equiposAprobados: estadoPorCategoria.get(c.id)?.equipos.length ?? 0,
        }))}
        guardando={generando}
        onCerrar={() => setModalGenerar(false)}
        onConfirmar={(cfgs) => void handleConfirmarGenerar(cfgs)}
      />

      {/* ConfirmDialog · Descartar borrador en bloque */}
      <ConfirmDialog
        abierto={dialogoDescartar}
        variante="motivo"
        riesgo
        titulo="Descartar borrador de grupos de la parada"
        descripcion="Se descartarán los grupos y cruces en borrador de todas las categorías de esta parada y quedará un registro inmutable en el historial."
        etiquetaMotivo="Motivo de descarte (obligatorio)"
        placeholderMotivo="ej. Error al asignar equipos antes de publicar…"
        textoConfirmar="Descartar borrador"
        cargando={descartando}
        onCancelar={() => setDialogoDescartar(false)}
        onConfirmar={(motivo) => void handleDescartarBloque(motivo)}
      />
    </div>
  );
}
