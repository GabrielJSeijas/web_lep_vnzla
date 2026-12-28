"use client";

import type { ReactNode } from "react";
import { IconoBuscar } from "../Iconos";

// Piezas visuales compartidas por Preinscripciones y Equipos (paleta sobria LEP).

export const BOTON_BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lep-navy)] disabled:cursor-not-allowed disabled:opacity-50 lg:min-h-10";
export const BOTON_LIMA = `${BOTON_BASE} border-[var(--lep-lime)] bg-[var(--lep-lime)] uppercase tracking-wide text-[var(--lep-navy)] hover:brightness-95`;
export const BOTON_NAVY = `${BOTON_BASE} border-[var(--lep-navy)] bg-[var(--lep-navy)] text-white hover:opacity-90`;
export const BOTON_CONTORNO = `${BOTON_BASE} border-[var(--lep-border-strong)] bg-[var(--lep-surface)] text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]`;
export const BOTON_PELIGRO = `${BOTON_BASE} border-[var(--lep-danger-border)] bg-[var(--lep-danger-bg)] text-[var(--lep-danger)] hover:brightness-95`;
export const INPUT =
  "min-h-11 w-full rounded-lg border border-[var(--lep-border-strong)] bg-[var(--lep-surface)] px-3 text-sm text-[var(--lep-text)] placeholder:text-[var(--lep-text-soft)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--lep-navy)] lg:min-h-10";

export function Buscador({ valor, onCambio, placeholder, etiqueta }: { valor: string; onCambio: (v: string) => void; placeholder: string; etiqueta: string }) {
  return (
    <label className="relative block">
      <span className="sr-only">{etiqueta}</span>
      <IconoBuscar size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--lep-text-soft)]" />
      <input type="search" value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={placeholder} className={`${INPUT} pl-9`} />
    </label>
  );
}

export function Pildora({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={`min-h-9 rounded-full border px-3 text-[12px] font-extrabold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lep-navy)] ${
        activa ? "border-[var(--lep-navy)] bg-[var(--lep-navy)] text-white" : "border-[var(--lep-border-strong)] bg-[var(--lep-surface)] text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
      }`}
    >
      {children}
    </button>
  );
}

/** Alerta pegada a la fila: única zona donde se usa el rojo en esta pantalla. */
export function AlertaFila({ children }: { children: ReactNode }) {
  return (
    <p className="mt-1 flex items-start gap-1.5 rounded-md border border-[var(--lep-danger-border)] bg-[var(--lep-danger-bg)] px-2 py-1 text-[12px] font-semibold text-[var(--lep-danger)]">
      <span aria-hidden className="font-black">!</span>
      <span>{children}</span>
    </p>
  );
}

export function Seccion({ titulo, contador, children, accion }: { titulo: string; contador?: number; children: ReactNode; accion?: ReactNode }) {
  return (
    <section className="rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface)]">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[var(--lep-border)] bg-[var(--lep-surface-muted)] px-4 py-2.5">
        <h3 className="text-[13px] font-extrabold tracking-wide text-[var(--lep-navy)] uppercase">
          {titulo}
          {contador !== undefined && <span className="ml-1.5 font-semibold text-[var(--lep-text-muted)]">({contador})</span>}
        </h3>
        {accion}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** Interruptor de dos estados con foco y teclado reales (radiogroup). */
export function Decision({ valor, onCambio, nombre, deshabilitado }: { valor: "pendiente" | "aprobado" | "rechazado"; onCambio: (v: "aprobado" | "rechazado") => void; nombre: string; deshabilitado?: boolean }) {
  const base = "min-h-10 min-w-[4.5rem] px-3 text-[12px] font-extrabold transition focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[var(--lep-navy)] disabled:opacity-50";
  return (
    <div role="group" aria-label={`Decisión sobre ${nombre}`} className="inline-flex overflow-hidden rounded-lg border border-[var(--lep-border-strong)]">
      <button type="button" disabled={deshabilitado} aria-pressed={valor === "aprobado"} onClick={() => onCambio("aprobado")} className={`${base} ${valor === "aprobado" ? "bg-[var(--lep-lime)] text-[var(--lep-navy)]" : "bg-[var(--lep-surface)] text-[var(--lep-text-muted)]"}`}>
        Aprob.
      </button>
      <button type="button" disabled={deshabilitado} aria-pressed={valor === "rechazado"} onClick={() => onCambio("rechazado")} className={`${base} border-l border-[var(--lep-border-strong)] ${valor === "rechazado" ? "bg-[var(--lep-navy)] text-white" : "bg-[var(--lep-surface)] text-[var(--lep-text-muted)]"}`}>
        Rech.
      </button>
    </div>
  );
}

/** Contenedor Master-Detail: cola a la izquierda y ficha a la derecha; en móvil, dos pasos. */
export function MasterDetail({ lista, ficha, mostrarFicha }: { lista: ReactNode; ficha: ReactNode; mostrarFicha: boolean }) {
  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100dvh-5.5rem)] lg:flex-row lg:gap-5">
      <aside className={`${mostrarFicha ? "hidden lg:flex" : "flex"} min-h-0 w-full flex-col gap-3 lg:w-[33%] lg:min-w-[320px]`}>{lista}</aside>
      <div className={`${mostrarFicha ? "block" : "hidden lg:block"} min-h-0 min-w-0 flex-1 lg:overflow-x-hidden lg:overflow-y-auto lg:pr-1`}>{ficha}</div>
    </div>
  );
}
