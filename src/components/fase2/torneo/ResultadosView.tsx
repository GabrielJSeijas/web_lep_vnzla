"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { IconoAlerta, IconoTorneo } from "@/components/admin/Iconos";
import { EmptyState } from "@/components/admin/ui";
import { rutaGrilla, rutaGrupos } from "@/lib/admin/rutas";
import type { BloqueHorario, TableroFase2 } from "@/lib/fase2/tipos";
import {
  construirSeriesDesdeTablero,
  leerOverlayParada,
  overlayVacio,
} from "./adaptador";
import { StandingsTable } from "./StandingsTable";
import { TorneoTabs } from "./TorneoTabs";
import type { FilaTablaExplicada, OverlayParada, SerieTorneo } from "./tipos";
import {
  calcularTablaExplicada,
  extraerPartidosDeSeries,
  obtenerCorteClasificacion,
} from "./utilidades";

export interface ResultadosViewProps {
  edicionId: number;
  edicionNombre: string;
  categorias: { id: number; nombre: string; codigo: string }[];
  tableros: TableroFase2[];
  bloquesIniciales: BloqueHorario[];
  retiradosIds: number[];
  catInicial: string;
  grpInicial: string;
  vistaInicial: "grupo" | "todos";
}

interface GrupoTablaCalculado {
  letra: string;
  titulo: string;
  filas: FilaTablaExplicada[];
  sinPartidos: boolean;
}

export function ResultadosView({
  edicionId,
  categorias,
  tableros,
  bloquesIniciales,
  retiradosIds,
  catInicial,
  grpInicial,
  vistaInicial,
}: ResultadosViewProps) {
  const router = useRouter();
  const [overlay, setOverlay] = useState<OverlayParada>(() => overlayVacio(edicionId));
  const [hidratado, setHidratado] = useState(false);

  const [catActivaId, setCatActivaId] = useState<number>(() => {
    const parsed = Number(catInicial);
    if (parsed && categorias.some((c) => c.id === parsed)) return parsed;
    return categorias[0]?.id ?? 0;
  });
  const [vistaDesktop, setVistaDesktop] = useState<"grupo" | "todos">(vistaInicial);
  const [grupoActivo, setGrupoActivo] = useState<string>(grpInicial || "A");
  const [modoMovil, setModoMovil] = useState<"resumen" | "completa">("resumen");

  useEffect(() => {
    setOverlay(leerOverlayParada(edicionId));
    setHidratado(true);
  }, [edicionId]);

  const retiradosSet = useMemo(() => new Set(retiradosIds), [retiradosIds]);

  const tablerosPorCat = useMemo(
    () => new Map(tableros.map((t) => [t.categoria.id, t])),
    [tableros],
  );

  // Construye tablas por categoría desde datos reales + overlay por edicionId
  const resumenPorCategoria = useMemo(() => {
    const mapa = new Map<
      number,
      {
        catId: number;
        catNombre: string;
        estado: "SIN_GRUPOS" | "BORRADOR" | "OFICIAL";
        grupos: GrupoTablaCalculado[];
        corteTop: number;
      }
    >();

    for (const cat of categorias) {
      const tablero = tablerosPorCat.get(cat.id);
      if (!tablero) {
        mapa.set(cat.id, {
          catId: cat.id,
          catNombre: cat.nombre,
          estado: "SIN_GRUPOS",
          grupos: [],
          corteTop: 4,
        });
        continue;
      }

      const seriesCat: SerieTorneo[] = construirSeriesDesdeTablero({
        edicionId,
        tablero,
        bloques: bloquesIniciales,
        overlay,
      }).filter((s) => s.fase === "GRUPOS" && s.esVigente);

      if (seriesCat.length === 0) {
        mapa.set(cat.id, {
          catId: cat.id,
          catNombre: cat.nombre,
          estado: "SIN_GRUPOS",
          grupos: [],
          corteTop: 4,
        });
        continue;
      }

      const oficiales = seriesCat.filter((s) => s.estadoLlave === "OFICIAL");
      if (oficiales.length === 0) {
        mapa.set(cat.id, {
          catId: cat.id,
          catNombre: cat.nombre,
          estado: "BORRADOR",
          grupos: [],
          corteTop: 4,
        });
        continue;
      }

      const ovGrp = overlay.gruposPorCategoria[cat.id];
      const letras =
        ovGrp && ovGrp.grupos.length > 0
          ? ovGrp.grupos.map((g) => g.letra)
          : [...new Set(oficiales.map((s) => s.grupo ?? "A"))].sort();

      const nombrePorId = new Map(tablero.equipos.map((e) => [e.id, e.nombre]));
      const corteTop = obtenerCorteClasificacion(letras.length);

      const grupos: GrupoTablaCalculado[] = letras.map((letra) => {
        const seriesGrp = oficiales.filter((s) => (s.grupo ?? "A") === letra);
        const idsGrupo = new Set<number>(
          ovGrp?.grupos.find((g) => g.letra === letra)?.equipoIds ?? [],
        );
        for (const s of seriesGrp) {
          if (s.local) idsGrupo.add(s.local.id);
          if (s.visitante) idsGrupo.add(s.visitante.id);
        }
        const equiposGrupo =
          idsGrupo.size > 0
            ? [...idsGrupo].map((id) => ({
                id,
                nombre: nombrePorId.get(id) ?? `Equipo ${id}`,
                grupo: letra,
                retirado: retiradosSet.has(id),
              }))
            : tablero.equipos.map((e) => ({
                id: e.id,
                nombre: e.nombre,
                grupo: letra,
                retirado: retiradosSet.has(e.id),
              }));

        const filas = calcularTablaExplicada(
          equiposGrupo,
          extraerPartidosDeSeries(seriesGrp),
        );
        const sinPartidos = filas.every((f) => f.pj === 0);

        return {
          letra,
          titulo: `Grupo ${letra} · ${cat.nombre}`,
          filas,
          sinPartidos,
        };
      });

      mapa.set(cat.id, {
        catId: cat.id,
        catNombre: cat.nombre,
        estado: "OFICIAL",
        grupos,
        corteTop,
      });
    }

    return mapa;
  }, [bloquesIniciales, categorias, edicionId, overlay, retiradosSet, tablerosPorCat]);

  const catInfo = resumenPorCategoria.get(catActivaId);
  const grupos = catInfo?.grupos ?? [];
  const grupoValido = grupos.some((g) => g.letra === grupoActivo)
    ? grupoActivo
    : grupos[0]?.letra ?? "A";
  const hayMultiGrupos = grupos.length > 1;

  if (!hidratado) {
    return (
      <div className="flex flex-1 flex-col">
        <TorneoTabs activa="tablas" edicionId={edicionId} />
        <div className="p-6">
          <div className="h-64 animate-pulse rounded-[14px] bg-[#e2e8f0]" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <TorneoTabs
        activa="tablas"
        edicionId={edicionId}
        categoriaId={catActivaId}
      />

      {/* Barra superior: categorías + toggle [Por grupo | Todos] */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 sm:px-6"
        style={{
          background: "var(--lep-surface, #ffffff)",
          borderBottomColor: "var(--lep-border, #e2e8f0)",
        }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {categorias.map((c) => {
            const activa = c.id === catActivaId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCatActivaId(c.id);
                  setGrupoActivo("A");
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
              </button>
            );
          })}
        </div>

        {/* Toggle desktop [Por grupo | Todos] */}
        {hayMultiGrupos && catInfo?.estado === "OFICIAL" && (
          <div
            className="hidden h-8 overflow-hidden rounded-[8px] border sm:inline-flex"
            style={{ borderColor: "var(--lep-border-strong, #cbd5e1)" }}
          >
            {(["grupo", "todos"] as const).map((modo) => {
              const activo = vistaDesktop === modo;
              return (
                <button
                  key={modo}
                  type="button"
                  onClick={() => setVistaDesktop(modo)}
                  className="cursor-pointer px-3.5 text-[12px] font-bold first:border-r-0"
                  style={
                    activo
                      ? {
                          background: "var(--lep-navy, #0f2147)",
                          color: "#ffffff",
                        }
                      : {
                          background: "var(--lep-surface, #ffffff)",
                          color: "var(--lep-navy, #0f2147)",
                        }
                  }
                >
                  {modo === "grupo" ? "Por grupo" : "Todos"}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Pestañas de grupo (ocultas si solo existe Grupo A) */}
      {catInfo?.estado === "OFICIAL" && hayMultiGrupos && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 sm:px-6 ${
            vistaDesktop === "todos" ? "sm:hidden" : ""
          }`}
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderBottomColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {grupos.map((g) => {
              const activo = g.letra === grupoValido;
              return (
                <button
                  key={g.letra}
                  type="button"
                  onClick={() => setGrupoActivo(g.letra)}
                  className="inline-flex h-7 cursor-pointer items-center rounded-full border px-3 text-[11.5px] font-bold"
                  style={
                    activo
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
                  Grupo {g.letra} ({g.filas.length})
                </button>
              );
            })}
          </div>
          <span
            className="hidden text-[11.5px] font-semibold sm:inline"
            style={{ color: "var(--lep-text-muted, #5b677c)" }}
          >
            Actualizado en vivo
          </span>
        </div>
      )}

      {/* Contenido */}
      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
        {!catInfo || catInfo.estado === "SIN_GRUPOS" ? (
          <div className="mx-auto my-8 w-full max-w-[480px]">
            <EmptyState
              icono={<IconoTorneo size={22} />}
              titulo="Todavía no hay grupos en esta categoría"
              descripcion="Genera y publica los grupos en el paso 1 para ver la tabla de posiciones oficial."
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
        ) : catInfo.estado === "BORRADOR" ? (
          <div className="mx-auto my-8 w-full max-w-[480px]">
            <EmptyState
              icono={<IconoAlerta size={22} />}
              titulo="Los grupos están en borrador"
              descripcion="Publica los grupos en el paso 1 para habilitar las tablas oficiales de posiciones."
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
        ) : (
          <>
            {/* Toggle móvil 390px: [Resumen | Completa] */}
            <div
              className="flex h-9 overflow-hidden rounded-[8px] border sm:hidden"
              style={{ borderColor: "var(--lep-border-strong, #cbd5e1)" }}
            >
              {(["resumen", "completa"] as const).map((modo) => {
                const activo = modoMovil === modo;
                return (
                  <button
                    key={modo}
                    type="button"
                    onClick={() => setModoMovil(modo)}
                    className="flex-1 cursor-pointer text-[12px] font-bold"
                    style={
                      activo
                        ? {
                            background: "var(--lep-navy, #0f2147)",
                            color: "#ffffff",
                          }
                        : {
                            background: "var(--lep-surface, #ffffff)",
                            color: "var(--lep-navy, #0f2147)",
                          }
                    }
                  >
                    {modo === "resumen" ? "Resumen" : "Completa (desliza →)"}
                  </button>
                );
              })}
            </div>

            {vistaDesktop === "todos" && hayMultiGrupos ? (
              <div className="grid grid-cols-1 gap-5">
                {grupos.map((g, idx) => (
                  <div
                    key={g.letra}
                    className={
                      g.letra === grupoValido ? "block" : "hidden sm:block"
                    }
                  >
                    <StandingsTable
                      titulo={g.titulo}
                      filas={g.filas}
                      corteTop={catInfo.corteTop}
                      modoMovil={modoMovil}
                      edicionId={edicionId}
                      categoriaId={catInfo.catId}
                      grupo={g.letra}
                      sinPartidos={g.sinPartidos}
                      mostrarReglas={idx === grupos.length - 1}
                      onEquipoClick={(fila) =>
                        router.push(
                          rutaGrilla({
                            edicion: edicionId,
                            cat: catInfo.catId,
                            equipoId: fila.equipoId,
                          }),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            ) : (
              (() => {
                const g =
                  grupos.find((x) => x.letra === grupoValido) ?? grupos[0];
                if (!g) return null;
                return (
                  <StandingsTable
                    titulo={g.titulo}
                    filas={g.filas}
                    corteTop={catInfo.corteTop}
                    modoMovil={modoMovil}
                    edicionId={edicionId}
                    categoriaId={catInfo.catId}
                    grupo={g.letra}
                    sinPartidos={g.sinPartidos}
                    mostrarReglas
                    onEquipoClick={(fila) =>
                      router.push(
                        rutaGrilla({
                          edicion: edicionId,
                          cat: catInfo.catId,
                          equipoId: fila.equipoId,
                        }),
                      )
                    }
                  />
                );
              })()
            )}
          </>
        )}
      </div>
    </div>
  );
}
