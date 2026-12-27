"use client";

import { useEffect } from "react";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import {
  formatearHora12,
  type SerieDetalleEquipo,
} from "@/lib/equipo/contratos";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";

// Visor temporal en solo lectura para la parte de Stefano.
// Respeta exactamente la firma acordada para VerSerieModal de Gabriel,
// así que cuando Gabriel integre su componente bastará cambiar el import.

function IconoMedalla() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-label="Ganador del partido"
      className="shrink-0"
    >
      <path d="M7.5 3h9l-2 6h-5l-2-6Z" fill="#0f2147" />
      <circle
        cx="12"
        cy="14.5"
        r="6"
        fill="#c4f200"
        stroke="#0f2147"
        strokeWidth="1.75"
      />
      <path
        d="M12 11.4l.9 1.82 2 .29-1.45 1.41.34 2-1.79-.94-1.79.94.34-2-1.45-1.41 2-.29.9-1.82Z"
        fill="#0f2147"
      />
    </svg>
  );
}

export function DetalleSerieEquipoModal({
  serie,
  onCerrar,
}: {
  serie: SerieDetalleEquipo | null;
  onCerrar: () => void;
}) {
  useEffect(() => {
    if (!serie) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [serie, onCerrar]);

  if (!serie) return null;

  const localTexto =
    serie.localNombre ??
    etiquetaReglaPosicion(serie.reglaLocal, {
      multiplesGrupos: serie.multiplesGrupos,
    });
  const visTexto =
    serie.visitanteNombre ??
    etiquetaReglaPosicion(serie.reglaVisitante, {
      multiplesGrupos: serie.multiplesGrupos,
    });

  const esInterior = serie.formato === "INTERIOR";
  const tb = serie.tiebreakDesempate;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Serie ${localTexto} vs ${visTexto}`}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header
          className="border-b px-4 py-4 sm:px-6"
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderBottomColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#475569]">
              <span
                className="rounded px-2 py-0.5 text-[10.5px] font-black uppercase"
                style={{
                  background: "var(--lep-lime, #c4f200)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                {serie.categoriaNombre}
              </span>
              {serie.multiplesGrupos && (
                <span
                  className="text-[11px] font-black"
                  style={{ color: "var(--lep-navy, #0f2147)" }}
                >
                  Grupo {serie.grupo}
                </span>
              )}
              <span>· Jornada {serie.jornada}</span>
              <span>· {formatearHora12(serie.hora)}</span>
              {serie.cancha && <span>· Cancha {serie.cancha}</span>}
              {serie.fase === "ELIMINATORIA" && serie.etiqueta && (
                <span
                  className="font-black"
                  style={{ color: "var(--lep-navy, #0f2147)" }}
                >
                  · {serie.etiqueta}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onCerrar}
              aria-label="Cerrar"
              className="cursor-pointer rounded-lg border bg-white px-2.5 py-1 text-xs font-bold text-[#0f2147] hover:bg-slate-50"
              style={{ borderColor: "var(--lep-border-strong, #cbd5e1)" }}
            >
              Cerrar
            </button>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center justify-items-center gap-3 sm:gap-4">
            <LogoEquipoEquilibrado
              nombre={localTexto}
              logoUrl={serie.localLogo}
              tamano="lg"
              sinBorde
            />
            <div className="flex flex-col items-center gap-1">
              <span
                className="rounded-xl px-4 py-1.5 text-lg font-black tabular-nums text-white"
                style={{ background: "var(--lep-navy, #0f2147)" }}
              >
                {serie.marcador ?? "vs"}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                {esInterior ? "Serie · 2 duelos" : "Serie · 3 duelos"}
              </span>
            </div>
            <LogoEquipoEquilibrado
              nombre={visTexto}
              logoUrl={serie.visitanteLogo}
              tamano="lg"
              sinBorde
            />
          </div>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-6">
          {serie.duelos.length === 0 ? (
            <p className="rounded-xl border border-dashed p-5 text-center text-sm text-[#64748b]">
              Todavía no se han cargado partidos para esta serie.
            </p>
          ) : (
            serie.duelos.map((d) => {
              const ganaLocal =
                serie.localId != null && d.ganadorId === serie.localId;
              const ganaVis =
                serie.visitanteId != null && d.ganadorId === serie.visitanteId;
              const esWo = d.situacion === "WO";

              return (
                <section
                  key={d.orden}
                  className="rounded-xl border bg-white p-3.5"
                  style={{ borderColor: "var(--lep-border, #e2e8f0)" }}
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wide text-[#0f2147]">
                      Partido {d.orden}
                    </span>
                    {esWo ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-black text-[#0f2147]">
                        W.O.
                      </span>
                    ) : d.situacion === "PROGRAMADO" ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-bold text-[#64748b]">
                        Pendiente
                      </span>
                    ) : (
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10.5px] font-black"
                        style={{ background: "#eef3fb", color: "#0f2147" }}
                      >
                        Jugado
                      </span>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                    <div className="rounded-lg bg-[#f8fafc] p-2.5">
                      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-[#0f2147]">
                        <span className="truncate">{localTexto}</span>
                        {ganaLocal && <IconoMedalla />}
                      </p>
                      {d.localJugadores.length > 0 ? (
                        <ul className="space-y-0.5 text-xs font-medium text-[#334155]">
                          {d.localJugadores.map((nom, i) => (
                            <li key={i}>{nom}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-[#94a3b8]">
                          Alineación por confirmar
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-center justify-center gap-1 px-1">
                      {esWo ? (
                        <span className="text-xs font-black text-[#0f2147]">
                          W.O.
                        </span>
                      ) : d.sets.length > 0 ? (
                        d.sets.map((s) => (
                          <div
                            key={s.numero}
                            className="flex items-center gap-2 text-xs tabular-nums"
                          >
                            <span className="w-9 text-right text-[10.5px] font-bold uppercase text-[#64748b]">
                              {s.numero === 3 || s.superTiebreak
                                ? "ST"
                                : `Set ${s.numero}`}
                            </span>
                            <span className="rounded bg-[#f1f5f9] px-2 py-0.5 font-black text-[#0f2147]">
                              {s.juegosLocal} – {s.juegosVisitante}
                            </span>
                          </div>
                        ))
                      ) : (
                        <span className="text-xs font-semibold text-[#94a3b8]">
                          —
                        </span>
                      )}
                    </div>

                    <div className="rounded-lg bg-[#f8fafc] p-2.5">
                      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-[#0f2147]">
                        <span className="truncate">{visTexto}</span>
                        {ganaVis && <IconoMedalla />}
                      </p>
                      {d.visitanteJugadores.length > 0 ? (
                        <ul className="space-y-0.5 text-xs font-medium text-[#334155]">
                          {d.visitanteJugadores.map((nom, i) => (
                            <li key={i}>{nom}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-[#94a3b8]">
                          Alineación por confirmar
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              );
            })
          )}

          {esInterior && tb && (
            <section
              className="rounded-xl border p-3.5"
              style={{
                background: "#eef3fb",
                borderColor: "#c7d5ec",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-black uppercase tracking-wide text-[#0f2147]">
                    Supertie de desempate · Pareja 2
                  </p>
                  <p className="text-[11px] text-[#334155]">
                    Define el +3 de la serie (no suma partido, set ni juegos).
                  </p>
                </div>
                {tb.juegosLocal != null && tb.juegosVisitante != null ? (
                  <span
                    className="rounded-lg px-3 py-1 text-sm font-black tabular-nums text-white"
                    style={{ background: "var(--lep-navy, #0f2147)" }}
                  >
                    {tb.juegosLocal} – {tb.juegosVisitante}
                  </span>
                ) : (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0f2147]">
                    Pendiente
                  </span>
                )}
              </div>
              {tb.ganadorId != null && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-[#0f2147]">
                  <IconoMedalla />
                  <span>
                    Serie ganada por{" "}
                    {tb.ganadorId === serie.localId ? localTexto : visTexto}
                  </span>
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
