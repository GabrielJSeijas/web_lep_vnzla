"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { etiquetaSituacion } from "@/lib/formato";
import { IconoBuscar, IconoCheck, IconoChevronAbajo, IconoSedes } from "./Iconos";
import { StatusBadge } from "./ui";

export type FaseParada = "EN_JUEGO" | "PRE_TORNEO" | "FINALIZADA";

export interface ParadaResumen {
  id: number;
  ciudad: string;
  estadoNombre: string;
  situacion: string;
  fase: FaseParada;
  formato?: "CARACAS" | "REGIONES";
  numero?: number;
  temporada?: number;
}

export function etiquetaFase(fase: FaseParada): string {
  if (fase === "EN_JUEGO") return "En juego";
  if (fase === "FINALIZADA") return "Finalizada";
  return "Pre-torneo";
}

export function tonoFase(fase: FaseParada): "activo" | "neutro" {
  return fase === "EN_JUEGO" ? "activo" : "neutro";
}

function etiquetaBadge(p: ParadaResumen): string {
  return etiquetaSituacion(p.situacion as Parameters<typeof etiquetaSituacion>[0]);
}

export function SelectorParada({
  paradas,
  paradaActiva,
  enRutaGlobal,
  colapsada,
  onSeleccionar,
}: {
  paradas: ParadaResumen[];
  paradaActiva: ParadaResumen | null;
  enRutaGlobal: boolean;
  colapsada: boolean;
  onSeleccionar: (edicionId: number) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickFuera(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setAbierto(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAbierto(false);
    }
    if (abierto) {
      window.addEventListener("mousedown", onClickFuera);
      window.addEventListener("keydown", onKey);
    }
    return () => {
      window.removeEventListener("mousedown", onClickFuera);
      window.removeEventListener("keydown", onKey);
    };
  }, [abierto]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return paradas;
    return paradas.filter(
      (p) =>
        p.ciudad.toLowerCase().includes(q) ||
        p.estadoNombre.toLowerCase().includes(q),
    );
  }, [paradas, busqueda]);

  const grupos = useMemo(
    () =>
      [
        {
          titulo: "En juego",
          items: filtradas.filter((p) => p.situacion === "EN_JUEGO"),
        },
        {
          titulo: "Inscripciones abiertas",
          items: filtradas.filter((p) => p.situacion === "INSCRIPCIONES_ABIERTAS"),
        },
        {
          titulo: "Inscripciones cerradas",
          items: filtradas.filter((p) => p.situacion === "INSCRIPCIONES_CERRADAS"),
        },
        {
          titulo: "Próximamente",
          items: filtradas.filter((p) => p.situacion === "PROXIMAMENTE"),
        },
        {
          titulo: "Finalizadas",
          items: filtradas.filter((p) => p.situacion === "FINALIZADA"),
        },
      ].filter((g) => g.items.length > 0),
    [filtradas],
  );

  if (paradas.length === 0) {
    if (colapsada) return null;
    return (
      <div className="px-3.5 pt-3 pb-2">
        <div className="rounded-[10px] border border-white/15 bg-white/5 px-3 py-2.5 text-[11.5px] text-[#94a3b8]">
          Sin paradas creadas
        </div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={`relative ${colapsada ? "px-2 pt-3 pb-2" : "px-3.5 pt-2.5 pb-2"}`}
    >
      {!colapsada && (
        <div className="px-1 pb-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#7c8da8]">
          {enRutaGlobal ? "Parada (no afecta aquí)" : "Parada activa"}
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          setBusqueda("");
          setAbierto((v) => !v);
        }}
        title={
          colapsada && paradaActiva
            ? `${paradaActiva.ciudad} · ${etiquetaBadge(paradaActiva)}`
            : undefined
        }
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className={`relative w-full cursor-pointer rounded-[10px] border text-left transition-opacity ${enRutaGlobal ? "opacity-55 hover:opacity-85" : "opacity-100"
          } ${colapsada
            ? "flex h-10 items-center justify-center border-white/15 bg-white/10 text-white hover:bg-white/[0.15]"
            : "border-white/15 bg-white/[0.06] px-2.5 py-2 text-white hover:bg-white/[0.1]"
          }`}
      >
        {colapsada ? (
          <>
            <IconoSedes size={18} />
            {paradaActiva?.situacion === "EN_JUEGO" && (
              <span
                aria-hidden
                className="absolute top-1.5 right-1.5 size-2 rounded-full bg-[#c3e72e] ring-2 ring-[#0f2147]"
              />
            )}
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[13px] font-bold">
                {paradaActiva
                  ? `${paradaActiva.ciudad}${paradaActiva.temporada ? ` · ${paradaActiva.numero}.ª (${paradaActiva.temporada})` : ""}`
                  : "Elegir parada"}
              </span>
              <IconoChevronAbajo
                size={15}
                className="shrink-0 text-[#cbd5e1]"
              />
            </div>
            {paradaActiva && !enRutaGlobal && (
              <div className="mt-1.5 flex items-center gap-1.5">
                <StatusBadge
                  tono={tonoFase(paradaActiva.fase)}
                  className="!px-2 !py-0 !text-[10px]"
                >
                  {etiquetaBadge(paradaActiva)}
                </StatusBadge>
              </div>
            )}
          </>
        )}
      </button>

      {abierto && (
        <div
          role="listbox"
          aria-label="Seleccionar parada"
          className={`absolute z-[70] w-[296px] overflow-hidden rounded-[12px] border shadow-[0_18px_40px_rgba(9,21,48,0.28)] ${colapsada ? "left-[60px] top-3" : "left-3.5 top-[calc(100%-2px)]"
            }`}
          style={{
            background: "var(--lep-surface, #ffffff)",
            borderColor: "var(--lep-border-strong, #cbd5e1)",
          }}
        >
          {paradas.length > 6 && (
            <div
              className="border-b p-2"
              style={{ borderBottomColor: "var(--lep-border, #e2e8f0)" }}
            >
              <div className="relative">
                <IconoBuscar
                  size={14}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#5b677c]"
                />
                <input
                  type="text"
                  autoFocus
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar parada por ciudad…"
                  className="h-9 w-full rounded-[7px] border pl-8 pr-2.5 text-[12.5px] outline-none"
                  style={{
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                    color: "var(--lep-text, #0f172a)",
                    background: "var(--lep-surface-muted, #f8fafc)",
                  }}
                />
              </div>
            </div>
          )}

          <div className="max-h-[300px] overflow-y-auto p-1.5">
            {grupos.length === 0 ? (
              <div
                className="px-3 py-4 text-center text-[12px]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Sin coincidencias
              </div>
            ) : (
              grupos.map((grupo, idx) => (
                <div key={grupo.titulo} className={idx > 0 ? "mt-2" : ""}>
                  <div
                    className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.07em]"
                    style={{ color: "var(--lep-text-soft, #8592a6)" }}
                  >
                    {grupo.titulo}
                  </div>
                  {grupo.items.map((item) => {
                    const activa = paradaActiva?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={activa}
                        onClick={() => {
                          setAbierto(false);
                          onSeleccionar(item.id);
                        }}
                        className="flex w-full cursor-pointer flex-col gap-1.5 rounded-[8px] px-2.5 py-2 text-left text-[12.5px] hover:bg-[#f1f5f9]"
                        style={{
                          background: activa ? "#f1f5f9" : "transparent",
                          color: "var(--lep-navy, #0f2147)",
                        }}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5 font-bold">
                            {activa && (
                              <IconoCheck size={13} className="shrink-0" />
                            )}
                            <span className="truncate">{item.ciudad}</span>
                          </div>
                          <StatusBadge
                            tono={tonoFase(item.fase)}
                            className="shrink-0 !px-2 !py-0 !text-[9.5px]"
                          >
                            {etiquetaBadge(item)}
                          </StatusBadge>
                        </div>
                        <div
                          className="truncate text-[11px]"
                          style={{ color: "var(--lep-text-muted, #5b677c)" }}
                        >
                          {item.estadoNombre}
                          {item.temporada ? ` · ${item.numero}.ª ed. (${item.temporada})` : ""}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}