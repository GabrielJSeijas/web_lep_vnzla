"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconoChevronDerecha } from "@/components/admin/Iconos";
import { StatusBadge } from "@/components/admin/ui";
import { rutaTablas } from "@/lib/admin/rutas";
import type { FilaTablaExplicada } from "./tipos";

export interface StandingsTableProps {
  titulo: string;
  filas: FilaTablaExplicada[];
  /** Cantidad de equipos que clasifican según corte referencial (4 si 1 grupo, 2 si 2+ grupos). */
  corteTop: number;
  /** Modo compacto acoplable para la barra inferior de 5B. */
  compact?: boolean;
  /** En móvil 390px: "resumen" sin scroll H, o "completa" con 2 cols fijas. */
  modoMovil?: "resumen" | "completa";
  edicionId?: number;
  categoriaId?: number;
  grupo?: string;
  mostrarReglas?: boolean;
  sinPartidos?: boolean;
  onEquipoClick?: (fila: FilaTablaExplicada) => void;
}

const fmtDif = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

export function StandingsTable({
  titulo,
  filas,
  corteTop,
  compact = false,
  modoMovil = "resumen",
  edicionId,
  categoriaId,
  grupo,
  mostrarReglas = false,
  sinPartidos = false,
  onEquipoClick,
}: StandingsTableProps) {
  const [infoAbiertaId, setInfoAbiertaId] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (infoAbiertaId === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setInfoAbiertaId(null);
    }
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setInfoAbiertaId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [infoAbiertaId]);

  if (compact) {
    return (
      <div
        className="flex min-h-[42px] w-full flex-wrap items-center justify-between gap-2 border-t-2 px-3 py-2 text-[11.5px] sm:px-4"
        style={{
          background: "var(--lep-surface, #ffffff)",
          borderTopColor: "var(--lep-border, #e2e8f0)",
          color: "var(--lep-text, #0f172a)",
        }}
      >
        <div className="lep-tabular flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <strong style={{ color: "var(--lep-navy, #0f2147)" }}>{titulo}:</strong>
          {filas.slice(0, 6).map((f, idx) => (
            <span key={f.equipoId} className="inline-flex items-center gap-1 whitespace-nowrap">
              {idx > 0 && (
                <span style={{ color: "var(--lep-text-soft, #8592a6)" }}>·</span>
              )}
              <span style={{ color: "var(--lep-text-muted, #5b677c)" }}>
                #{f.posicion}
              </span>
              <span
                className={f.posicion <= corteTop ? "font-extrabold" : "font-semibold"}
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                {f.equipo}
              </span>
              <span style={{ color: "var(--lep-text-muted, #5b677c)" }}>
                ({f.puntos})
              </span>
            </span>
          ))}
        </div>
        <Link
          href={rutaTablas({
            edicion: edicionId,
            cat: categoriaId,
            grp: grupo,
          })}
          className="shrink-0 font-extrabold whitespace-nowrap hover:underline"
          style={{ color: "var(--lep-navy, #0f2147)" }}
        >
          Abrir 5C completa →
        </Link>
      </div>
    );
  }

  const filaInfo = infoAbiertaId !== null
    ? filas.find((f) => f.equipoId === infoAbiertaId && f.desempateAplicado)
    : null;

  const esSoloResumenMovil = modoMovil === "resumen";

  return (
    <div ref={containerRef} className="flex flex-col gap-3">
      <section
        className="overflow-hidden rounded-[14px] border"
        style={{
          background: "var(--lep-surface, #ffffff)",
          borderColor: "var(--lep-border, #e2e8f0)",
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 sm:px-5"
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderBottomColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <h3
            className="text-[12px] font-extrabold uppercase tracking-[0.04em]"
            style={{ color: "var(--lep-navy, #0f2147)" }}
          >
            {titulo}
          </h3>
          <span
            className="text-[11.5px] font-bold"
            style={{ color: "var(--lep-navy, #0f2147)" }}
          >
            Corte referencial: top {corteTop} clasifican
          </span>
        </div>

        {sinPartidos && (
          <div
            className="border-b px-4 py-2 text-[12px] font-semibold sm:px-5"
            style={{
              background: "#f8fafc",
              borderBottomColor: "var(--lep-border, #e2e8f0)",
              color: "var(--lep-text-muted, #5b677c)",
            }}
          >
            Sin partidos jugados aún · ordenado alfabéticamente.
          </div>
        )}

        <div className="w-full overflow-x-auto">
          <table className="lep-tabular w-full border-collapse">
            <thead>
              <tr
                className="border-b text-[10.5px] font-extrabold uppercase tracking-[0.04em] sm:text-[11px]"
                style={{
                  background: "var(--lep-surface, #ffffff)",
                  borderBottomColor: "var(--lep-border, #e2e8f0)",
                  color: "var(--lep-text-muted, #5b677c)",
                }}
              >
                <th
                  className={`sticky left-0 z-20 w-[40px] min-w-[40px] px-2 py-2.5 text-center sm:static sm:w-[48px] sm:px-3 ${
                    !esSoloResumenMovil ? "border-r sm:border-r-0" : ""
                  }`}
                  style={{
                    background: "var(--lep-surface, #ffffff)",
                    borderRightColor: "var(--lep-border, #e2e8f0)",
                  }}
                >
                  #
                </th>
                <th
                  className={`sticky left-[40px] z-20 min-w-[138px] px-2.5 py-2.5 text-left sm:static sm:min-w-[180px] sm:px-3 ${
                    !esSoloResumenMovil ? "border-r-2 sm:border-r-0" : ""
                  }`}
                  style={{
                    background: "var(--lep-surface, #ffffff)",
                    borderRightColor: "var(--lep-border-strong, #cbd5e1)",
                  }}
                >
                  Equipo
                </th>
                <th
                  className="px-2 py-2.5 text-center sm:w-[62px] sm:px-3"
                  style={{
                    background: "var(--lep-surface-muted, #f8fafc)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  Pts
                </th>
                <th
                  className="px-2 py-2.5 text-center sm:w-[58px] sm:px-3"
                  style={{
                    background: "var(--lep-surface-muted, #f8fafc)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  SG
                </th>
                <th
                  className={`${
                    esSoloResumenMovil ? "hidden sm:table-cell" : "table-cell"
                  } whitespace-nowrap px-2.5 py-2.5 text-center sm:w-[92px] sm:px-3`}
                >
                  PJ/PG/PP
                </th>
                <th className="whitespace-nowrap px-2 py-2.5 text-center sm:w-[72px] sm:px-3">
                  PG−PP
                </th>
                <th
                  className={`${
                    esSoloResumenMovil ? "hidden sm:table-cell" : "table-cell"
                  } whitespace-nowrap px-2.5 py-2.5 text-center sm:w-[76px] sm:px-3`}
                >
                  SF/SC
                </th>
                <th
                  className={`${
                    esSoloResumenMovil ? "hidden sm:table-cell" : "table-cell"
                  } whitespace-nowrap px-2.5 py-2.5 text-center sm:w-[70px] sm:px-3`}
                >
                  SF−SC
                </th>
                <th
                  className={`${
                    esSoloResumenMovil ? "hidden sm:table-cell" : "table-cell"
                  } whitespace-nowrap px-2.5 py-2.5 text-center sm:w-[80px] sm:px-3`}
                >
                  GF/GC
                </th>
                <th
                  className={`${
                    esSoloResumenMovil ? "hidden sm:table-cell" : "table-cell"
                  } whitespace-nowrap px-2.5 py-2.5 text-center sm:w-[74px] sm:px-3`}
                >
                  GF−GC
                </th>
                <th className="hidden w-[36px] px-2 py-2.5 sm:table-cell" />
              </tr>
            </thead>
            <tbody>
              {filas.map((f, idx) => {
                const esCorte = corteTop > 0 && idx + 1 === corteTop && idx + 1 < filas.length;
                const infoActiva = infoAbiertaId === f.equipoId;
                const rowBg = f.retirado ? "#fafbfc" : "var(--lep-surface, #ffffff)";

                return (
                  <tr
                    key={f.equipoId}
                    onClick={() => onEquipoClick?.(f)}
                    className={`transition-colors ${
                      onEquipoClick ? "cursor-pointer hover:bg-[#f8fafc]" : ""
                    } ${f.retirado ? "opacity-75" : ""}`}
                    style={{
                      borderBottom: esCorte
                        ? "2.5px solid var(--lep-navy, #0f2147)"
                        : idx + 1 === filas.length
                          ? "none"
                          : "1px solid var(--lep-border, #e2e8f0)",
                    }}
                  >
                    <td
                      className={`sticky left-0 z-10 px-2 py-3 text-center text-[12.5px] font-extrabold sm:static sm:px-3 sm:text-[13px] ${
                        !esSoloResumenMovil ? "border-r sm:border-r-0" : ""
                      }`}
                      style={{
                        background: rowBg,
                        borderRightColor: "var(--lep-border, #e2e8f0)",
                        color:
                          idx + 1 <= corteTop
                            ? "var(--lep-navy, #0f2147)"
                            : "var(--lep-text-muted, #5b677c)",
                      }}
                    >
                      {f.posicion}
                    </td>
                    <td
                      className={`sticky left-[40px] z-10 px-2.5 py-3 text-left sm:static sm:px-3 ${
                        !esSoloResumenMovil ? "border-r-2 sm:border-r-0" : ""
                      }`}
                      style={{
                        background: rowBg,
                        borderRightColor: "var(--lep-border-strong, #cbd5e1)",
                      }}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-[12.5px] sm:text-[13.5px] ${
                            idx + 1 <= corteTop ? "font-extrabold" : "font-bold"
                          }`}
                          style={{ color: "var(--lep-navy, #0f2147)" }}
                        >
                          {f.equipo}
                        </span>
                        {f.retirado && (
                          <>
                            <span
                              className="text-[10.5px] font-bold sm:hidden"
                              style={{ color: "var(--lep-text-muted, #5b677c)" }}
                            >
                              (R)
                            </span>
                            <StatusBadge tono="neutro" className="hidden sm:inline-flex">
                              Retirado
                            </StatusBadge>
                          </>
                        )}
                        {f.desempateAplicado && (
                          <button
                            type="button"
                            aria-label={`Ver criterio de desempate para ${f.equipo}`}
                            aria-expanded={infoActiva}
                            onClick={(e) => {
                              e.stopPropagation();
                              setInfoAbiertaId(infoActiva ? null : f.equipoId);
                            }}
                            className="inline-flex h-[18px] w-[18px] cursor-pointer items-center justify-center rounded-full border-[1.5px] text-[10px] font-black transition-colors"
                            style={
                              infoActiva
                                ? {
                                    background: "var(--lep-navy, #0f2147)",
                                    borderColor: "var(--lep-navy, #0f2147)",
                                    color: "var(--lep-lime, #c4f200)",
                                  }
                                : {
                                    background: "transparent",
                                    borderColor: "var(--lep-navy, #0f2147)",
                                    color: "var(--lep-navy, #0f2147)",
                                  }
                            }
                          >
                            i
                          </button>
                        )}
                      </div>
                    </td>
                    <td
                      className="px-2 py-3 text-center text-[14px] font-extrabold sm:px-3 sm:text-[15px]"
                      style={{
                        background: "var(--lep-surface-muted, #f8fafc)",
                        color: "var(--lep-navy, #0f2147)",
                      }}
                    >
                      {f.puntos}
                    </td>
                    <td
                      className="px-2 py-3 text-center text-[12.5px] font-extrabold sm:px-3 sm:text-[13px]"
                      style={{
                        background: "var(--lep-surface-muted, #f8fafc)",
                        color: "var(--lep-navy, #0f2147)",
                      }}
                    >
                      {f.sg}
                    </td>
                    <td
                      className={`${
                        esSoloResumenMovil ? "hidden sm:table-cell" : "table-cell"
                      } whitespace-nowrap px-2.5 py-3 text-center text-[12.5px] sm:px-3 sm:text-[13px]`}
                      style={{ color: "var(--lep-text-muted, #5b677c)" }}
                    >
                      {f.pj} / {f.pg} / {f.pp}
                    </td>
                    <td
                      className="whitespace-nowrap px-2 py-3 text-center text-[12.5px] font-bold sm:px-3 sm:text-[13px]"
                      style={{
                        color:
                          f.difPartidos < 0
                            ? "var(--lep-danger, #c81e1e)"
                            : "var(--lep-navy, #0f2147)",
                      }}
                    >
                      {fmtDif(f.difPartidos)}
                    </td>
                    <td
                      className={`${
                        esSoloResumenMovil ? "hidden sm:table-cell" : "table-cell"
                      } whitespace-nowrap px-2.5 py-3 text-center text-[12.5px] sm:px-3 sm:text-[13px]`}
                      style={{ color: "var(--lep-text-muted, #5b677c)" }}
                    >
                      {f.sf} / {f.sc}
                    </td>
                    <td
                      className={`${
                        esSoloResumenMovil ? "hidden sm:table-cell" : "table-cell"
                      } whitespace-nowrap px-2.5 py-3 text-center text-[12.5px] font-bold sm:px-3 sm:text-[13px]`}
                      style={{
                        color:
                          f.difSets < 0
                            ? "var(--lep-danger, #c81e1e)"
                            : "var(--lep-navy, #0f2147)",
                      }}
                    >
                      {fmtDif(f.difSets)}
                    </td>
                    <td
                      className={`${
                        esSoloResumenMovil ? "hidden sm:table-cell" : "table-cell"
                      } whitespace-nowrap px-2.5 py-3 text-center text-[12.5px] sm:px-3 sm:text-[13px]`}
                      style={{ color: "var(--lep-text-muted, #5b677c)" }}
                    >
                      {f.gf} / {f.gc}
                    </td>
                    <td
                      className={`${
                        esSoloResumenMovil ? "hidden sm:table-cell" : "table-cell"
                      } whitespace-nowrap px-2.5 py-3 text-center text-[12.5px] font-bold sm:px-3 sm:text-[13px]`}
                      style={{
                        color:
                          f.difJuegos < 0
                            ? "var(--lep-danger, #c81e1e)"
                            : "var(--lep-navy, #0f2147)",
                      }}
                    >
                      {fmtDif(f.difJuegos)}
                    </td>
                    <td className="hidden px-2 py-3 text-center sm:table-cell">
                      {onEquipoClick && (
                        <IconoChevronDerecha
                          size={14}
                          className="inline-block opacity-45"
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {filaInfo && filaInfo.desempateAplicado && (
        <div
          role="region"
          aria-label="Detalle del desempate aplicado"
          className="rounded-[10px] px-4 py-3 text-[12px] leading-relaxed text-white shadow-[0_12px_28px_rgba(9,21,48,0.22)] sm:max-w-[520px]"
          style={{ background: "var(--lep-navy, #0f2147)" }}
        >
          <div className="flex items-start justify-between gap-3">
            <strong style={{ color: "var(--lep-lime, #c4f200)" }}>
              Desempate aplicado: {filaInfo.equipo} y{" "}
              {filaInfo.desempateAplicado.rivales.join(", ")} ({filaInfo.puntos} pts)
            </strong>
            <button
              type="button"
              onClick={() => setInfoAbiertaId(null)}
              className="cursor-pointer text-[11px] font-bold text-[#cbd5e1] hover:text-white"
            >
              Cerrar
            </button>
          </div>
          <div className="mt-1 text-[#e2e8f0]">
            {filaInfo.desempateAplicado.titulo} · {filaInfo.desempateAplicado.detalle}
          </div>
        </div>
      )}

      {mostrarReglas && (
        <details
          className="rounded-[12px] border px-4 py-3 text-[12px] leading-relaxed"
          style={{
            background: "var(--lep-surface, #ffffff)",
            borderColor: "var(--lep-border, #e2e8f0)",
            color: "var(--lep-text-muted, #5b677c)",
          }}
        >
          <summary
            className="cursor-pointer font-extrabold"
            style={{ color: "var(--lep-navy, #0f2147)" }}
          >
            Reglas de puntuación y desempate oficial
          </summary>
          <div className="mt-2 flex flex-col gap-1">
            <div>
              · <strong style={{ color: "var(--lep-navy, #0f2147)" }}>Puntuación por serie:</strong>{" "}
              1 pt por partido ganado + 3 pts por ganar la serie (6–0 o 5–1).
            </div>
            <div>
              · <strong style={{ color: "var(--lep-navy, #0f2147)" }}>W.O.:</strong>{" "}
              se registra 2–0 en sets únicamente (0 juegos al diferencial).
            </div>
            <div>
              · <strong style={{ color: "var(--lep-navy, #0f2147)" }}>Orden de desempate:</strong>{" "}
              1. Pts · 2. Series ganadas (SG) · 3. PG−PP · 4. SF−SC · 5. GF−GC · 6. Enfrentamiento directo (series, luego partidos) · 7. Orden alfabético.
            </div>
          </div>
        </details>
      )}
    </div>
  );
}
