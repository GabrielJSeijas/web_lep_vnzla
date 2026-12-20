"use client";

import { useEffect, useMemo, useState } from "react";
import { IconoCerrar } from "@/components/admin/Iconos";
import { StatusBadge } from "@/components/admin/ui";
import type { ConfigGrupoCategoria } from "./tipos";
import {
  calcularVistaPreviaGrupos,
  jornadasRoundRobinExacto,
  letrasGrupo,
} from "./utilidades";

export interface CategoriaParaModalGrupos {
  id: number;
  nombre: string;
  equiposAprobados: number;
}

export interface ModalGenerarGruposProps {
  abierto: boolean;
  categorias: CategoriaParaModalGrupos[];
  guardando: boolean;
  onCerrar: () => void;
  onConfirmar: (configs: ConfigGrupoCategoria[]) => void;
}

export function ModalGenerarGrupos(props: ModalGenerarGruposProps) {
  if (!props.abierto) return null;
  return <ModalGenerarGruposInner {...props} />;
}

function ModalGenerarGruposInner({
  categorias,
  guardando,
  onCerrar,
  onConfirmar,
}: ModalGenerarGruposProps) {
  const [configs, setConfigs] = useState<ConfigGrupoCategoria[]>(() =>
    categorias.map((c) => {
      const elegible = c.equiposAprobados >= 2;
      const defaultGrupos = 1;
      const defaultJornadas = elegible
        ? Math.max(1, jornadasRoundRobinExacto(c.equiposAprobados))
        : 1;
      return {
        categoriaId: c.id,
        categoriaNombre: c.nombre,
        incluir: elegible,
        equiposAprobados: c.equiposAprobados,
        numGrupos: defaultGrupos,
        jornadas: defaultJornadas,
      };
    }),
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !guardando) onCerrar();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [guardando, onCerrar]);

  function actualizar(catId: number, patch: Partial<ConfigGrupoCategoria>) {
    setConfigs((prev) =>
      prev.map((c) => {
        if (c.categoriaId !== catId) return c;
        const next = { ...c, ...patch };
        if (patch.numGrupos !== undefined) {
          const maxG = Math.max(1, Math.floor(c.equiposAprobados / 2));
          const g = Math.max(1, Math.min(maxG, patch.numGrupos));
          next.numGrupos = g;
          // Ajusta jornadas sugeridas al tamaño del subgrupo mayor al cambiar cantidad de grupos
          const tamMax = Math.ceil(c.equiposAprobados / g);
          next.jornadas = Math.max(1, jornadasRoundRobinExacto(tamMax));
        }
        return next;
      }),
    );
  }

  const resumen = useMemo(() => {
    let cats = 0;
    let series = 0;
    let partidos = 0;
    for (const c of configs) {
      if (!c.incluir || c.equiposAprobados < 2) continue;
      const vp = calcularVistaPreviaGrupos(
        c.equiposAprobados,
        c.numGrupos,
        c.jornadas,
      );
      cats++;
      series += vp.seriesTotal;
      partidos += vp.partidosTotal;
    }
    return { cats, series, partidos };
  }, [configs]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lep-gen-grupos-title"
      className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4"
      style={{ background: "rgba(9, 21, 48, 0.56)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !guardando) onCerrar();
      }}
    >
      <div
        className="flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-none border sm:max-h-[90dvh] sm:max-w-[960px] sm:rounded-[14px]"
        style={{
          background: "var(--lep-surface, #ffffff)",
          borderColor: "var(--lep-border, #e2e8f0)",
          boxShadow: "0 26px 60px rgba(9, 21, 48, 0.30)",
        }}
      >
        {/* Cabecera */}
        <div
          className="flex shrink-0 items-start justify-between gap-3 border-b px-5 py-4 sm:px-6"
          style={{
            background: "var(--lep-navy, #0f2147)",
            borderBottomColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <div>
            <h2
              id="lep-gen-grupos-title"
              className="text-[17px] font-extrabold text-white sm:text-[19px]"
            >
              Generar grupos de la parada
            </h2>
            <p className="mt-0.5 text-[12px] text-[#cbd5e1] sm:text-[12.5px]">
              Configura todas las categorías antes de crear los borradores de cruces.
            </p>
          </div>
          <button
            type="button"
            disabled={guardando}
            onClick={onCerrar}
            aria-label="Cerrar modal"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] border border-white/20 text-white hover:bg-white/10 disabled:opacity-50"
          >
            <IconoCerrar size={16} />
          </button>
        </div>

        {/* Cuerpo: tabla en desktop, tarjetas en móvil 390px */}
        <div className="flex-1 overflow-y-auto">
          {guardando ? (
            <div className="flex flex-col gap-3 p-6">
              <div className="h-12 animate-pulse rounded-[10px] bg-[#e2e8f0]" />
              <div className="h-12 animate-pulse rounded-[10px] bg-[#e2e8f0]" />
              <div className="h-12 animate-pulse rounded-[10px] bg-[#e2e8f0]" />
              <p
                className="text-center text-[13px] font-bold"
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                Generando borradores de grupos y series (D1, D2, D3)…
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <table className="hidden w-full border-collapse sm:table">
                <thead>
                  <tr
                    className="border-b text-left text-[11px] font-extrabold uppercase tracking-[0.05em]"
                    style={{
                      background: "var(--lep-surface-muted, #f8fafc)",
                      borderBottomColor: "var(--lep-border, #e2e8f0)",
                      color: "var(--lep-text-muted, #5b677c)",
                    }}
                  >
                    <th className="w-[64px] px-4 py-3 text-center">Inc.</th>
                    <th className="w-[160px] px-4 py-3">Categoría</th>
                    <th className="w-[92px] px-4 py-3">Aprob.</th>
                    <th className="w-[128px] px-4 py-3">Grupos</th>
                    <th className="w-[116px] px-4 py-3">Jornadas</th>
                    <th className="px-4 py-3">Vista previa en vivo</th>
                  </tr>
                </thead>
                <tbody>
                  {configs.map((c) => {
                    const omitida = c.equiposAprobados < 2;
                    const maxGrupos = Math.max(1, Math.floor(c.equiposAprobados / 2));
                    const vp = calcularVistaPreviaGrupos(
                      c.equiposAprobados,
                      c.numGrupos,
                      c.jornadas,
                    );
                    const tieneAlerta =
                      omitida || vp.hayImpar || vp.alertaJornadas !== "EXACTA";

                    return (
                      <tr
                        key={c.categoriaId}
                        className="border-b text-[13px]"
                        style={{
                          background:
                            omitida || !c.incluir
                              ? "var(--lep-surface-muted, #f8fafc)"
                              : "var(--lep-surface, #ffffff)",
                          borderBottomColor: "var(--lep-border, #e2e8f0)",
                          color:
                            omitida || !c.incluir
                              ? "var(--lep-text-soft, #8592a6)"
                              : "var(--lep-text, #0f172a)",
                        }}
                      >
                        <td className="px-4 py-3.5 text-center">
                          <input
                            type="checkbox"
                            disabled={omitida}
                            checked={!omitida && c.incluir}
                            onChange={(e) =>
                              actualizar(c.categoriaId, { incluir: e.target.checked })
                            }
                            aria-label={`Incluir ${c.categoriaNombre}`}
                            className="h-4 w-4 cursor-pointer accent-[#0f2147] disabled:cursor-not-allowed"
                          />
                        </td>
                        <td className="px-4 py-3.5 font-extrabold" style={{ color: omitida ? undefined : "var(--lep-navy, #0f2147)" }}>
                          {c.categoriaNombre}
                        </td>
                        <td className="lep-tabular px-4 py-3.5 font-semibold">
                          {c.equiposAprobados} eq.
                        </td>
                        <td className="px-4 py-3.5">
                          {omitida ? (
                            "—"
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              <select
                                disabled={!c.incluir}
                                aria-label={`Grupos para ${c.categoriaNombre}`}
                                value={c.numGrupos}
                                onChange={(e) =>
                                  actualizar(c.categoriaId, {
                                    numGrupos: Number(e.target.value),
                                  })
                                }
                                className="h-9 w-[86px] rounded-[7px] border bg-white px-2 text-[13px] font-bold disabled:opacity-50"
                                style={{
                                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                                  color: "var(--lep-navy, #0f2147)",
                                }}
                              >
                                {Array.from({ length: maxGrupos }, (_, i) => i + 1).map(
                                  (n) => (
                                    <option key={n} value={n}>
                                      {n}
                                    </option>
                                  ),
                                )}
                              </select>
                              <span
                                className="text-[11px]"
                                style={{ color: "var(--lep-text-muted, #5b677c)" }}
                              >
                                ({letrasGrupo(c.numGrupos).join(", ")})
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {omitida ? (
                            "—"
                          ) : (
                            <input
                              type="number"
                              min={1}
                              max={20}
                              disabled={!c.incluir}
                              aria-label={`Jornadas para ${c.categoriaNombre}`}
                              value={c.jornadas}
                              onChange={(e) =>
                                actualizar(c.categoriaId, {
                                  jornadas: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="lep-tabular h-9 w-[74px] rounded-[7px] border bg-white px-2 text-center text-[13px] font-bold disabled:opacity-50"
                              style={{
                                borderColor: "var(--lep-border-strong, #cbd5e1)",
                                color: "var(--lep-navy, #0f2147)",
                              }}
                            />
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {omitida ? (
                            <span
                              className="text-[12px] font-bold"
                              style={{ color: "var(--lep-danger, #c81e1e)" }}
                            >
                              {vp.avisos[0]}
                            </span>
                          ) : !c.incluir ? (
                            <span className="text-[12px]">Omitida manualmente</span>
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              <span
                                className="lep-tabular text-[12.5px] font-bold"
                                style={{ color: "var(--lep-navy, #0f2147)" }}
                              >
                                {vp.repartoTexto} · {vp.seriesTotal} series (
                                {vp.partidosTotal} partidos)
                              </span>
                              <span
                                className={`text-[11.5px] ${
                                  tieneAlerta ? "font-bold" : ""
                                }`}
                                style={{
                                  color: tieneAlerta
                                    ? "var(--lep-danger, #c81e1e)"
                                    : "var(--lep-text-muted, #5b677c)",
                                }}
                              >
                                {vp.avisos.join(" · ")}
                              </span>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Móvil 390px: tarjetas apiladas */}
              <div className="flex flex-col gap-2.5 p-3 sm:hidden">
                {configs.map((c) => {
                  const omitida = c.equiposAprobados < 2;
                  const maxGrupos = Math.max(1, Math.floor(c.equiposAprobados / 2));
                  const vp = calcularVistaPreviaGrupos(
                    c.equiposAprobados,
                    c.numGrupos,
                    c.jornadas,
                  );
                  const tieneAlerta =
                    omitida || vp.hayImpar || vp.alertaJornadas !== "EXACTA";

                  return (
                    <div
                      key={c.categoriaId}
                      className="flex flex-col gap-2 rounded-[12px] border p-3"
                      style={{
                        background:
                          omitida || !c.incluir
                            ? "var(--lep-surface-muted, #f8fafc)"
                            : "var(--lep-surface, #ffffff)",
                        borderColor: "var(--lep-border, #e2e8f0)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-[14px] font-extrabold" style={{ color: "var(--lep-navy, #0f2147)" }}>
                          <input
                            type="checkbox"
                            disabled={omitida}
                            checked={!omitida && c.incluir}
                            onChange={(e) =>
                              actualizar(c.categoriaId, { incluir: e.target.checked })
                            }
                            className="h-4 w-4 accent-[#0f2147]"
                          />
                          {c.categoriaNombre} · {c.equiposAprobados} aprob.
                        </label>
                        <StatusBadge tono={omitida || !c.incluir ? "neutro" : "activo"}>
                          {omitida || !c.incluir ? "Omitida" : "Incluida"}
                        </StatusBadge>
                      </div>

                      {!omitida && c.incluir && (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="flex flex-col gap-1">
                              <span
                                className="text-[10.5px] font-bold uppercase"
                                style={{ color: "var(--lep-text-muted, #5b677c)" }}
                              >
                                Grupos
                              </span>
                              <select
                                value={c.numGrupos}
                                onChange={(e) =>
                                  actualizar(c.categoriaId, {
                                    numGrupos: Number(e.target.value),
                                  })
                                }
                                className="h-10 rounded-[7px] border bg-white px-2.5 text-[13px] font-bold"
                                style={{
                                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                                  color: "var(--lep-navy, #0f2147)",
                                }}
                              >
                                {Array.from({ length: maxGrupos }, (_, i) => i + 1).map(
                                  (n) => (
                                    <option key={n} value={n}>
                                      {n} ({letrasGrupo(n).join(", ")})
                                    </option>
                                  ),
                                )}
                              </select>
                            </div>
                            <div className="flex flex-col gap-1">
                              <span
                                className="text-[10.5px] font-bold uppercase"
                                style={{ color: "var(--lep-text-muted, #5b677c)" }}
                              >
                                Jornadas
                              </span>
                              <input
                                type="number"
                                min={1}
                                max={20}
                                value={c.jornadas}
                                onChange={(e) =>
                                  actualizar(c.categoriaId, {
                                    jornadas: Math.max(1, Number(e.target.value) || 1),
                                  })
                                }
                                className="lep-tabular h-10 rounded-[7px] border bg-white px-2 text-center text-[13px] font-bold"
                                style={{
                                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                                  color: "var(--lep-navy, #0f2147)",
                                }}
                              />
                            </div>
                          </div>
                          <div
                            className="lep-tabular text-[12px] font-semibold"
                            style={{ color: "var(--lep-navy, #0f2147)" }}
                          >
                            {vp.repartoTexto} · {vp.seriesTotal} series ({vp.partidosTotal}{" "}
                            partidos)
                          </div>
                          <div
                            className={`text-[11.5px] ${tieneAlerta ? "font-bold" : ""}`}
                            style={{
                              color: tieneAlerta
                                ? "var(--lep-danger, #c81e1e)"
                                : "var(--lep-text-muted, #5b677c)",
                            }}
                          >
                            {vp.avisos.join(" · ")}
                          </div>
                        </>
                      )}

                      {omitida && (
                        <div
                          className="text-[11.5px] font-bold"
                          style={{ color: "var(--lep-danger, #c81e1e)" }}
                        >
                          Menos de 2 equipos aprobados
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Pie fijo */}
        <div
          className="flex shrink-0 flex-col gap-2.5 border-t px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderTopColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <div
            className="lep-tabular text-center text-[12.5px] sm:text-left sm:text-[13px]"
            style={{ color: "var(--lep-text, #0f172a)" }}
          >
            Total a crear:{" "}
            <strong style={{ color: "var(--lep-navy, #0f2147)" }}>
              {resumen.cats} categoría{resumen.cats === 1 ? "" : "s"}
            </strong>{" "}
            ·{" "}
            <strong style={{ color: "var(--lep-navy, #0f2147)" }}>
              {resumen.series} series
            </strong>{" "}
            ·{" "}
            <strong style={{ color: "var(--lep-navy, #0f2147)" }}>
              {resumen.partidos} partidos
            </strong>{" "}
            <span className="hidden sm:inline">(3 por serie)</span>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              disabled={guardando}
              onClick={onCerrar}
              className="h-10 cursor-pointer rounded-[8px] border px-4 text-[12.5px] font-bold disabled:opacity-50"
              style={{
                background: "var(--lep-surface, #ffffff)",
                borderColor: "var(--lep-border-strong, #cbd5e1)",
                color: "var(--lep-navy, #0f2147)",
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={guardando || resumen.cats === 0}
              onClick={() => onConfirmar(configs)}
              className="h-11 cursor-pointer rounded-[8px] px-5 text-[12px] font-extrabold uppercase tracking-[0.03em] disabled:cursor-not-allowed disabled:opacity-50 sm:h-10"
              style={{
                background: "var(--lep-lime, #c4f200)",
                color: "var(--lep-navy, #0f2147)",
              }}
            >
              {guardando ? "Generando…" : "Confirmar y generar grupos"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
