"use client";

import { useEffect } from "react";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import { StatusBadge } from "@/components/admin/ui";

export interface PartidoFixtureEquipo {
  id: number;
  jornada: number;
  hora: string | null;
  cancha: string | null;
  fase: "GRUPOS" | "ELIMINATORIA";
  etiqueta: string | null;
  rivalNombre: string | null;
  rivalLogo: string | null;
  /** Ej. "2–1" cuando ya se jugó algún partido de la serie */
  marcador: string | null;
  resultado: "GANADO" | "PERDIDO" | "EMPATE" | "PENDIENTE";
}

export interface EquipoFixtureSeleccionado {
  id: number;
  nombre: string;
  logoUrl: string | null;
  categoriaNombre: string;
  grupo?: string;
  multiplesGrupos?: boolean;
  partidos: PartidoFixtureEquipo[];
}

function formatearHora12(hora: string | null): string {
  if (!hora) return "Sin hora";
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!m) return hora;
  const h24 = Number(m[1]);
  const min = m[2];
  const suf = h24 >= 12 ? "pm" : "am";
  const h12 = h24 % 12 || 12;
  return `${h12}:${min} ${suf}`;
}

export function DrawerFixtureEquipo({
  equipo,
  onCerrar,
}: {
  equipo: EquipoFixtureSeleccionado | null;
  onCerrar: () => void;
}) {
  useEffect(() => {
    if (!equipo) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [equipo, onCerrar]);

  if (!equipo) return null;

  const ordenados = [...equipo.partidos].sort(
    (a, b) => a.jornada - b.jornada || a.id - b.id,
  );
  const jugados = ordenados.filter((p) => p.resultado !== "PENDIENTE").length;
  const pendientes = ordenados.length - jugados;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onClick={onCerrar}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Partidos de ${equipo.nombre}`}
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header
          className="flex items-start justify-between gap-3 border-b p-5"
          style={{
            background: "var(--lep-surface-muted)",
            borderBottomColor: "var(--lep-border)",
          }}
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <LogoEquipoEquilibrado
              nombre={equipo.nombre}
              logoUrl={equipo.logoUrl}
              tamano="md"
              sinBorde
            />
            <div className="min-w-0">
              <h2 className="truncate text-lg font-black text-[var(--lep-navy)]">
                {equipo.nombre}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span
                  className="rounded px-2 py-0.5 text-[10px] font-black uppercase"
                  style={{
                    background: "var(--lep-lime)",
                    color: "var(--lep-navy)",
                  }}
                >
                  {equipo.categoriaNombre}
                </span>
                {equipo.multiplesGrupos && equipo.grupo && (
                  <span
                    className="text-[11px] font-black"
                    style={{ color: "var(--lep-navy)" }}
                  >
                    Grupo {equipo.grupo}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[11px] font-semibold text-[var(--lep-text-muted)]">
                {ordenados.length} serie(s) · {jugados} jugada(s) · {pendientes}{" "}
                pendiente(s)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="cursor-pointer rounded-lg border bg-white px-2.5 py-1 text-xs font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
            style={{ borderColor: "var(--lep-border-strong)" }}
          >
            Cerrar
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4">
          {ordenados.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-[var(--lep-text-muted)]">
              Este equipo todavía no tiene enfrentamientos asignados.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {ordenados.map((p) => (
                <li
                  key={p.id}
                  className="rounded-xl border bg-white p-3"
                  style={{ borderColor: "var(--lep-border)" }}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded px-2 py-0.5 text-[10.5px] font-black uppercase text-white"
                        style={{ background: "var(--lep-navy)" }}
                      >
                        J{p.jornada}
                      </span>
                      <span className="text-[11px] font-bold text-[var(--lep-navy)]">
                        {formatearHora12(p.hora)}
                      </span>
                      {p.cancha && (
                        <span className="text-[11px] font-semibold text-[var(--lep-text-muted)]">
                          · Cancha {p.cancha}
                        </span>
                      )}
                      {p.fase === "ELIMINATORIA" && p.etiqueta && (
                        <span
                          className="text-[10.5px] font-black"
                          style={{ color: "var(--lep-navy)" }}
                        >
                          · {p.etiqueta}
                        </span>
                      )}
                    </div>

                    {p.resultado === "GANADO" && p.marcador ? (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10.5px] font-black tabular-nums"
                        style={{ background: "#eef3fb", color: "var(--lep-navy, #0f2147)" }}
                      >
                        {p.marcador} · G
                      </span>
                    ) : p.resultado === "PERDIDO" && p.marcador ? (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10.5px] font-black tabular-nums text-[#c81e1e]">
                        {p.marcador} · P
                      </span>
                    ) : p.marcador ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-black tabular-nums text-[var(--lep-navy)]">
                        {p.marcador}
                      </span>
                    ) : (
                      <StatusBadge tono="neutro" className="!px-2 !py-0 !text-[10px]">
                        Pendiente
                      </StatusBadge>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-black uppercase text-[var(--lep-text-muted)]">
                      vs
                    </span>
                    <LogoEquipoEquilibrado
                      nombre={p.rivalNombre ?? "Por definir"}
                      logoUrl={p.rivalLogo}
                      tamano="sm"
                      sinBorde
                    />
                    <span className="min-w-0 truncate text-sm font-bold text-[var(--lep-navy)]">
                      {p.rivalNombre ?? "Por definir"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
