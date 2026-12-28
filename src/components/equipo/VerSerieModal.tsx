"use client";

import { useEffect } from "react";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";
import type { SerieDetalleEquipo } from "@/server/queries/equipo";

function IconoMedalla() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" role="img" aria-label="Ganador" className="shrink-0">
      <path d="M7.5 3h9l-2 6h-5l-2-6Z" fill="#0f2147" />
      <circle cx="12" cy="14.5" r="6" fill="#c4f200" stroke="#0f2147" strokeWidth="1.75" />
      <path
        d="M12 11.4l.9 1.82 2 .29-1.45 1.41.34 2-1.79-.94-1.79.94.34-2-1.45-1.41 2-.29.9-1.82Z"
        fill="#0f2147"
      />
    </svg>
  );
}

function hora12(hora: string | null): string {
  if (!hora) return "Hora por definir";
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!m) return hora;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "pm" : "am"}`;
}

function Lado({
  nombre,
  logo,
  regla,
  multiplesGrupos,
}: {
  nombre: string | null;
  logo: string | null;
  regla: string | null;
  multiplesGrupos: boolean;
}) {
  const texto = nombre ?? etiquetaReglaPosicion(regla, { multiplesGrupos });
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
      <LogoEquipoEquilibrado nombre={texto} logoUrl={logo} tamano="lg" sinBorde />
      {!nombre && <span className="text-[11px] font-bold text-slate-500">{texto}</span>}
    </div>
  );
}

function Jugadores({ nombres }: { nombres: string[] }) {
  if (nombres.length === 0) {
    return <p className="text-[11px] font-semibold italic text-slate-400">Alineación por confirmar</p>;
  }
  return (
    <ul className="space-y-0.5">
      {nombres.map((n) => (
        <li key={n} className="text-xs font-semibold text-[#0f2147]">
          {n}
        </li>
      ))}
    </ul>
  );
}

export function VerSerieModal({
  serie,
  onCerrar,
}: {
  serie: SerieDetalleEquipo | null;
  onCerrar: () => void;
}) {
  useEffect(() => {
    if (!serie) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [serie, onCerrar]);

  if (!serie) return null;

  const interior = serie.formato === "INTERIOR";
  const titulo =
    serie.fase === "ELIMINATORIA" && serie.etiqueta ? serie.etiqueta : `Jornada ${serie.jornada}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Serie de ${serie.categoriaNombre}`}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 p-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-[#c4f200] px-2 py-0.5 text-[10px] font-black uppercase text-[#0f2147]">
                {serie.categoriaNombre}
              </span>
              {serie.multiplesGrupos && (
                <span className="text-[11px] font-black text-[#0f2147]">Grupo {serie.grupo}</span>
              )}
            </div>
            <p className="mt-1.5 text-sm font-black text-[#0f2147]">{titulo}</p>
            <p className="text-[11px] font-semibold text-slate-500">
              {hora12(serie.hora)}
              {serie.cancha ? ` · Cancha ${serie.cancha}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="min-h-11 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-[#0f2147] hover:bg-slate-50"
          >
            Cerrar
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="flex items-center gap-2">
            <Lado nombre={serie.localNombre} logo={serie.localLogo} regla={serie.reglaLocal} multiplesGrupos={serie.multiplesGrupos} />
            <div className="shrink-0 text-center">
              <p className="text-2xl font-black tabular-nums text-[#0f2147]">{serie.marcador ?? "vs"}</p>
              {serie.situacion === "WO" && <p className="text-[10px] font-black uppercase text-slate-500">W.O.</p>}
            </div>
            <Lado nombre={serie.visitanteNombre} logo={serie.visitanteLogo} regla={serie.reglaVisitante} multiplesGrupos={serie.multiplesGrupos} />
          </div>

          <ul className="space-y-3">
            {serie.duelos.map((d) => {
              const cerrado = d.situacion === "JUGADO" || d.situacion === "WO";
              const ganaLocal = d.ganadorId !== null && d.ganadorId === serie.localId;
              const ganaVis = d.ganadorId !== null && d.ganadorId === serie.visitanteId;
              return (
                <li key={d.orden} className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase text-slate-500">Partido {d.orden}</span>
                    {!cerrado && <span className="text-[11px] font-bold text-slate-400">Pendiente</span>}
                    {d.situacion === "WO" && <span className="text-[11px] font-black text-slate-500">W.O.</span>}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="mb-1 flex h-4 items-center">{ganaLocal && <IconoMedalla />}</div>
                      <Jugadores nombres={d.localJugadores} />
                    </div>
                    <div>
                      <div className="mb-1 flex h-4 items-center">{ganaVis && <IconoMedalla />}</div>
                      <Jugadores nombres={d.visitanteJugadores} />
                    </div>
                  </div>
                  {d.sets.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {d.sets.map((s) => (
                        <span
                          key={s.numero}
                          className="rounded-md bg-[#eef3fb] px-2 py-0.5 text-xs font-black tabular-nums text-[#0f2147]"
                        >
                          {s.superTiebreak ? "ST " : ""}
                          {s.juegosLocal}–{s.juegosVisitante}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {interior && serie.tiebreakDesempate && (
            <div className="rounded-xl border border-[#c4f200] bg-[#f7ffd1] p-3">
              <p className="text-[11px] font-black uppercase text-[#0f2147]">Supertie de desempate</p>
              <p className="mt-1 flex items-center gap-2 text-sm font-black tabular-nums text-[#0f2147]">
                {serie.tiebreakDesempate.juegosLocal !== null && serie.tiebreakDesempate.juegosVisitante !== null
                  ? `${serie.tiebreakDesempate.juegosLocal}–${serie.tiebreakDesempate.juegosVisitante}`
                  : "Pendiente"}
                {serie.tiebreakDesempate.ganadorId !== null && <IconoMedalla />}
              </p>
              {serie.tiebreakDesempate.ganadorId !== null && (
                <p className="text-[11px] font-semibold text-slate-600">
                  Ganó{" "}
                  {serie.tiebreakDesempate.ganadorId === serie.localId
                    ? (serie.localNombre ?? "el local")
                    : (serie.visitanteNombre ?? "el visitante")}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
