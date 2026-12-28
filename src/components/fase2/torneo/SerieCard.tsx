"use client";

import type { DragEventHandler, MouseEventHandler } from "react";
import { IconoGrip } from "@/components/admin/Iconos";
import { CategoryChip } from "@/components/admin/ui";
import type { SerieTorneo } from "./tipos";
import { formatearMarcadorSets, resumirSerie } from "./utilidades";

export interface DragHandleProps {
  draggable: boolean;
  onDragStart: DragEventHandler<HTMLElement>;
  onDragEnd: DragEventHandler<HTMLElement>;
  onMouseDown?: MouseEventHandler<HTMLElement>;
}

export interface SerieCardProps {
  serie: SerieTorneo;
  variante?: "default" | "tray";
  seleccionada?: boolean;
  /** Cuando el filtro de categoría oculta otras series, se muestran atenuadas. */
  atenuada?: boolean;
  tieneConflicto?: boolean;
  arrastrando?: boolean;
  soloLectura?: boolean;
  dragHandleProps?: DragHandleProps;
  onClick?: () => void;
  className?: string;
}

export function SerieCard({
  serie,
  variante = "default",
  seleccionada = false,
  atenuada = false,
  tieneConflicto = false,
  arrastrando = false,
  soloLectura = false,
  dragHandleProps,
  onClick,
  className = "",
}: SerieCardProps) {
  const resumen = resumirSerie(serie);
  const localNombre = serie.local?.nombre ?? "Por definir";
  const visitanteNombre = serie.visitante?.nombre ?? "Por definir";
  const subEtiqueta =
    serie.fase === "ELIMINATORIA"
      ? serie.etiquetaLlave ?? serie.ronda ?? "Llave"
      : `Grp ${serie.grupo ?? "A"}`;

  if (atenuada) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full cursor-pointer rounded-[9px] border border-dashed px-2.5 py-3 text-center text-[11.5px] font-semibold transition-opacity hover:opacity-90 ${className}`}
        style={{
          background: "#edf0f5",
          borderColor: "var(--lep-border-strong, #cbd5e1)",
          color: "var(--lep-text-muted, #5b677c)",
        }}
      >
        <div>
          Ocupada · [{serie.categoriaNombre}] {subEtiqueta}
        </div>
        <div className="mt-0.5 text-[11px] font-normal">(cancha compartida)</div>
      </button>
    );
  }

  if (variante === "tray") {
    return (
      <div
        className={`inline-flex max-w-full items-center gap-1.5 rounded-[8px] border border-dashed px-2 py-1 text-[11.5px] font-bold transition-shadow ${
          arrastrando ? "opacity-50" : "hover:shadow-sm"
        } ${className}`}
        style={{
          background: "var(--lep-surface, #ffffff)",
          borderColor: seleccionada
            ? "var(--lep-navy, #0f2147)"
            : "var(--lep-border-strong, #cbd5e1)",
          color: "var(--lep-navy, #0f2147)",
        }}
      >
        {!soloLectura && dragHandleProps && (
          <span
            role="button"
            tabIndex={-1}
            aria-label={`Arrastrar ${localNombre} vs ${visitanteNombre}`}
            data-drag-handle="true"
            className="inline-flex cursor-grab touch-none items-center rounded p-0.5 active:cursor-grabbing"
            style={{ color: "var(--lep-text-soft, #8592a6)" }}
            {...dragHandleProps}
          >
            <IconoGrip size={13} />
          </span>
        )}
        <button
          type="button"
          onClick={onClick}
          className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 text-left"
        >
          <CategoryChip className="px-1.5 py-0 text-[10.5px]">
            {serie.categoriaNombre}
          </CategoryChip>
          <span className="text-[11px] font-semibold" style={{ color: "var(--lep-text-muted, #5b677c)" }}>
            {subEtiqueta}
          </span>
          <span className="truncate">
            {localNombre} vs {visitanteNombre}
          </span>
        </button>
      </div>
    );
  }

  const borderColor = seleccionada
    ? "var(--lep-navy, #0f2147)"
    : tieneConflicto
      ? "var(--lep-danger-border, #f5c2c2)"
      : "var(--lep-border-strong, #cbd5e1)";

  return (
    <article
      className={`group flex w-full flex-col gap-1.5 rounded-[10px] border px-2.5 py-2 transition-all ${
        seleccionada ? "border-2 shadow-[0_4px_12px_rgba(15,33,71,0.14)]" : ""
      } ${arrastrando ? "opacity-45 ring-2 ring-[#0f2147]/30" : ""} ${className}`}
      style={{
        background: "var(--lep-surface, #ffffff)",
        borderColor,
      }}
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="flex min-w-0 items-center gap-1">
          {!soloLectura && dragHandleProps && (
            <span
              role="button"
              tabIndex={-1}
              aria-label={`Arrastrar serie ${localNombre} vs ${visitanteNombre}`}
              data-drag-handle="true"
              className="inline-flex shrink-0 cursor-grab touch-none items-center rounded p-0.5 hover:bg-[#f1f5f9] active:cursor-grabbing"
              style={{ color: "var(--lep-text-soft, #8592a6)" }}
              {...dragHandleProps}
              onClick={(e) => e.stopPropagation()}
            >
              <IconoGrip size={14} />
            </span>
          )}
          <CategoryChip className="px-1.5 py-0 text-[10.5px]">
            {serie.categoriaNombre}
          </CategoryChip>
          <span
            className="truncate font-bold"
            style={{ color: "var(--lep-text-muted, #5b677c)" }}
          >
            {subEtiqueta}
          </span>
        </div>

        <span
          className="lep-tabular shrink-0 font-extrabold"
          style={{
            color:
              resumen.estadoSerie === "COMPLETADA"
                ? "var(--lep-navy, #0f2147)"
                : "var(--lep-text-muted, #5b677c)",
          }}
        >
          {resumen.duelosJugados}/{resumen.duelosTotal}
        </span>
      </div>

      <button
        type="button"
        onClick={onClick}
        className="flex w-full cursor-pointer flex-col gap-1 text-left"
      >
        <div className="flex items-baseline justify-between gap-2">
          <span
            className="truncate text-[12.5px] font-extrabold leading-tight"
            style={{ color: "var(--lep-navy, #0f2147)" }}
          >
            {localNombre} vs {visitanteNombre}
          </span>
          {resumen.duelosJugados > 0 && (
            <span
              className="lep-tabular shrink-0 text-[11px] font-extrabold"
              style={{ color: "var(--lep-navy, #0f2147)" }}
            >
              {resumen.marcadorTexto}
            </span>
          )}
        </div>

        <div className="mt-0.5 flex flex-col">
          {serie.duelos.map((d) => {
            const cargado = d.situacion === "JUGADO" || d.situacion === "WO";
            const opcional =
              serie.fase === "ELIMINATORIA" &&
              d.orden === 3 &&
              !cargado &&
              resumen.ganadorSerieId !== null;
            return (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 border-t border-dashed py-0.5 text-[11px]"
                style={{ borderTopColor: "var(--lep-border, #e2e8f0)" }}
              >
                <span style={{ color: "var(--lep-text-muted, #5b677c)" }}>
                  D{d.orden}
                  {d.horaEstimada ? ` ${d.horaEstimada}` : ""}
                </span>
                <span
                  className={`lep-tabular truncate ${cargado ? "font-extrabold" : "font-normal"}`}
                  style={{
                    color: cargado
                      ? "var(--lep-navy, #0f2147)"
                      : "var(--lep-text-soft, #8592a6)",
                  }}
                >
                  {opcional ? "Opcional" : formatearMarcadorSets(d)}
                </span>
              </div>
            );
          })}
        </div>
      </button>
    </article>
  );
}
