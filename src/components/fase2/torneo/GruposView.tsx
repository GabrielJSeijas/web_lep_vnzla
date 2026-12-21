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
  construirSeriesDesdeTablero,
  ejecutarDescartarGruposBloque,
  ejecutarGenerarGruposBloque,
  ejecutarPublicarGruposBloque,
  ejecutarReasignarCruceBorrador,
  ejecutarRecalcularGruposAfectados,
} from "./adaptador";
import { ModalGenerarGrupos } from "./ModalGenerarGrupos";
import { TorneoTabs } from "./TorneoTabs";
import type {
  ConfigGrupoCategoria,
  GrupoBorrador,
  SerieTorneo,
} from "./tipos";
import { useArrastreSerie } from "./useArrastreSerie";
import {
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

  const [gruposEditados, setGruposEditados] = useState<Record<number, GrupoBorrador[]>>({});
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

  // Construye vista unificada por categoría desde PostgreSQL (+ cambios locales en borrador antes de recalcular)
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

    for (const cat of categorias) {
      const tablero = tablerosPorCat.get(cat.id);
      const equipos = tablero?.equipos ?? [];
      const partidosGrp = (tablero?.partidos ?? []).filter(
        (p) => p.fase === "GRUPOS" && p.esVigente,
      );

      if (tablero && partidosGrp.length > 0) {
        const estadoBD: EstadoLlave = partidosGrp.some((p) => p.estadoLlave === "OFICIAL")
          ? "OFICIAL"
          : "BORRADOR";
        const seriesBD = construirSeriesDesdeTablero({
          edicionId,
          tablero,
          bloques: [],
        }).filter((s) => s.fase === "GRUPOS" && s.esVigente);

        const letras = [
          ...new Set([
            ...equipos.map((e) => e.grupo ?? "A"),
            ...seriesBD.map((s) => s.grupo ?? "A"),
          ]),
        ].sort();
        const gruposBD: GrupoBorrador[] = letras.map((letra) => {
          const ids = new Set<number>();
          for (const e of equipos) {
            if ((e.grupo ?? "A") === letra) ids.add(e.id);
          }
          for (const s of seriesBD) {
            if ((s.grupo ?? "A") === letra) {
              if (s.local) ids.add(s.local.id);
              if (s.visitante) ids.add(s.visitante.id);
            }
          }
          return { letra, equipoIds: [...ids], desactualizado: false };
        });

        const maxJ = partidosGrp.reduce((m, p) => Math.max(m, p.jornada), 1);
        mapa.set(cat.id, {
          catId: cat.id,
          catNombre: cat.nombre,
          equipos,
          estado: estadoBD,
          grupos: estadoBD === "BORRADOR" && gruposEditados[cat.id] ? gruposEditados[cat.id] : gruposBD,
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
  }, [categorias, edicionId, gruposEditados, tablerosPorCat]);

  const categoriasConGrupos = useMemo(
    () => [...estadoPorCategoria.values()].filter((c) => c.estado !== null),
    [estadoPorCategoria],
  );
  const hayBorrador = categoriasConGrupos.some((c) => c.estado === "BORRADOR");
  const esOficial = categoriasConGrupos.length > 0 && !hayBorrador;
  const sinGrupos = categoriasConGrupos.length === 0;

  // Asegura categoría activa válida al pasar de Estado A -> C (permite abrir categorías elegibles sin generar)
  const catActiva = (() => {
    const sel = estadoPorCategoria.get(catActivaId);
    if (sel && (sel.estado !== null || sel.equipos.length >= 2)) return sel;
    return categoriasConGrupos[0] ?? sel;
  })();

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

  function ejecutarSwapEquipos(catId: number, equipoAId: number, equipoBId: number) {
    if (equipoAId === equipoBId) return;
    const actual = estadoPorCategoria.get(catId);
    if (!actual) return;

    const nuevosGrupos = actual.grupos.map((gr) => ({
      ...gr,
      equipoIds: gr.equipoIds.map((id) =>
        id === equipoAId ? equipoBId : id === equipoBId ? equipoAId : id,
      ),
      desactualizado:
        gr.equipoIds.includes(equipoAId) || gr.equipoIds.includes(equipoBId)
          ? true
          : gr.desactualizado,
    }));
    setGruposEditados((prev) => ({ ...prev, [catId]: nuevosGrupos }));
    setMenuMoverEquipoId(null);
    toast.ok("Equipos intercambiados. Pulsa «Recalcular cruces» para guardar en BD.");
  }

  function ejecutarTrasladoLibre(catId: number, equipoId: number, grupoDestino: string) {
    const actual = estadoPorCategoria.get(catId);
    if (!actual) return;
    const origen = actual.grupos.find((gr) => gr.equipoIds.includes(equipoId));
    if (!origen || origen.letra === grupoDestino) return;
    const nombreEq = actual.equipos.find((e) => e.id === equipoId)?.nombre ?? `Equipo ${equipoId}`;

    const nuevosGrupos = actual.grupos.map((gr) => {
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
    setGruposEditados((prev) => ({ ...prev, [catId]: nuevosGrupos }));
    setMenuMoverEquipoId(null);
    toast.ok(
      `${nombreEq} movido al Grupo ${grupoDestino}. Recalcula los grupos afectados antes de publicar.`,
    );
  }

  async function recalcularGruposAfectados(catId: number) {
    const actual = estadoPorCategoria.get(catId);
    if (!actual) return;
    const afectados = actual.grupos.filter((gr) => gr.desactualizado);
    if (afectados.length === 0) return;

    const res = await ejecutarRecalcularGruposAfectados({
      edicionId,
      categoriaId: catId,
      gruposAfectados: afectados,
      jornadas: actual.numJornadas,
    });
    if (!res.ok) {
      toast.error(res.mensaje ?? "No se pudieron recalcular los grupos.");
      return;
    }
    setGruposEditados((prev) => {
      const next = { ...prev };
      delete next[catId];
      return next;
    });
    toast.ok(res.mensaje ?? "Cruces recalculados en BD.");
    router.refresh();
  }

  async function clickSwapCruce(serie: SerieTorneo, lado: "LOCAL" | "VISITANTE") {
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
    const resVal = validarIntercambioCruceMismaJornada(
      catActiva.series,
      seleccionSwapCruce.serieId,
      seleccionSwapCruce.lado,
      serie.id,
      lado,
    );
    const origen = seleccionSwapCruce;
    setSeleccionSwapCruce(null);
    if (!resVal.ok) {
      toast.error(resVal.error);
      return;
    }
    const sA = catActiva.series.find((x) => x.id === origen.serieId);
    const sB = serie;
    if (!sA?.duelos[0] || !sB.duelos[0]) return;
    const eqA = origen.lado === "LOCAL" ? sA.local?.id : sA.visitante?.id;
    const eqB = lado === "LOCAL" ? sB.local?.id : sB.visitante?.id;
    if (!eqA || !eqB) return;

    const [r1, r2] = await Promise.all([
      ejecutarReasignarCruceBorrador({
        partidoId: sA.duelos[0].id,
        lado: origen.lado,
        equipoId: eqB,
        jornadaEsperada: sA.jornada,
      }),
      ejecutarReasignarCruceBorrador({
        partidoId: sB.duelos[0].id,
        lado,
        equipoId: eqA,
        jornadaEsperada: sB.jornada,
      }),
    ]);
    if (!r1.ok || !r2.ok) {
      toast.error(r1.mensaje ?? r2.mensaje ?? "No se pudo intercambiar el cruce.");
      return;
    }
    toast.ok("Cruce intercambiado dentro de la misma jornada.");
    router.refresh();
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
      setModalGenerar(false);
      if (res.ok) {
        setGruposEditados({});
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
      const res = await ejecutarPublicarGruposBloque({
        edicionId,
        usuario,
      });
      if (res.ok) {
        setGruposEditados({});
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
      const res = await ejecutarDescartarGruposBloque({
        edicionId,
        motivo,
        usuario,
      });
      setDialogoDescartar(false);
      if (res.ok) {
        setGruposEditados({});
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
                const sinGenerar = !info || info.estado === null;
                const sinCupo = sinGenerar && (info?.equipos.length ?? 0) < 2;
                const activa = catActiva.catId === c.id;
                const tieneAlerta =
                  info?.estado === "BORRADOR" &&
                  gruposTienenErrorParaPublicar(info.grupos) !== null;

                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={sinCupo}
                    onClick={() => {
                      setCatActivaId(c.id);
                      setMenuMoverEquipoId(null);
                      setSeleccionSwapCruce(null);
                    }}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold whitespace-nowrap disabled:cursor-default ${
                      sinCupo ? "opacity-65" : ""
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
                            color: sinCupo
                              ? "var(--lep-text-muted, #5b677c)"
                              : "var(--lep-navy, #0f2147)",
                          }
                    }
                  >
                    <span>
                      {c.nombre}
                      {sinCupo ? " (omitida)" : sinGenerar ? " (sin abrir)" : ""}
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

            <div className="flex flex-wrap items-center gap-2">
              {!soloLectura &&
                !bloqueadoPreTorneo &&
                categorias.some((c) => {
                  const inf = estadoPorCategoria.get(c.id);
                  return (!inf || inf.estado === null) && (inf?.equipos.length ?? 0) >= 2;
                }) && (
                  <button
                    type="button"
                    onClick={() => setModalGenerar(true)}
                    className="inline-flex h-8 cursor-pointer items-center rounded-[7px] px-3 text-[11.5px] font-extrabold whitespace-nowrap"
                    style={{
                      background: "var(--lep-lime, #c4f200)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  >
                    Generar grupos pendientes
                  </button>
                )}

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

          {/* Categoría elegible aún sin grupos */}
          {catActiva.estado === null && catActiva.equipos.length >= 2 && (
            <div className="p-4 pb-0 sm:p-6 sm:pb-0">
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border p-5"
                style={{
                  background: "var(--lep-surface, #ffffff)",
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                }}
              >
                <div>
                  <h3
                    className="text-[15px] font-extrabold"
                    style={{ color: "var(--lep-navy, #0f2147)" }}
                  >
                    {catActiva.catNombre} aún no tiene grupos generados
                  </h3>
                  <p
                    className="mt-0.5 text-[12.5px]"
                    style={{ color: "var(--lep-text-muted, #5b677c)" }}
                  >
                    Tiene {catActiva.equipos.length} equipos aprobados listos para generar borrador sin afectar las categorías ya publicadas.
                  </p>
                </div>
                {!soloLectura && !bloqueadoPreTorneo && (
                  <button
                    type="button"
                    onClick={() => setModalGenerar(true)}
                    className="inline-flex h-10 cursor-pointer items-center rounded-[8px] px-4 text-[12px] font-extrabold uppercase tracking-[0.03em]"
                    style={{
                      background: "var(--lep-lime, #c4f200)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  >
                    Generar grupos pendientes
                  </button>
                )}
              </div>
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

      {/* Modal Estado B (si ya hay categorías publicadas, solo ofrece las pendientes con ≥2 eq.) */}
      <ModalGenerarGrupos
        abierto={modalGenerar}
        categorias={categorias
          .filter((c) => {
            if (sinGrupos) return true;
            const inf = estadoPorCategoria.get(c.id);
            return (!inf || inf.estado === null) && (inf?.equipos.length ?? 0) >= 2;
          })
          .map((c) => ({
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
