"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export interface SlideLepworking {
  src: string | null;
  alt: string;
  etiqueta: string;
}

const FONDOS_PLACEHOLDER = [
  "bg-gradient-to-br from-[#071026] via-[#0f2147] to-[#1e45ae]",
  "bg-gradient-to-br from-[#0f2147] via-[#16296e] to-[#234ab5]",
  "bg-gradient-to-br from-[#091530] via-[#132668] to-[#0f2147]",
] as const;

export function CarruselLepworking({ slides }: { slides: SlideLepworking[] }) {
  const total = slides.length;
  // Clon del último al inicio y del primero al final para ciclo infinito sin rebobinar.
  const pista = total > 1 ? [slides[total - 1]!, ...slides, slides[0]!] : slides;
  const [pos, setPos] = useState(total > 1 ? 1 : 0);
  const [animado, setAnimado] = useState(true);
  const touchStartX = useRef<number | null>(null);

  const realIdx = total > 1 ? (pos - 1 + total) % total : 0;

  useEffect(() => {
    if (!animado) {
      const id = requestAnimationFrame(() => setAnimado(true));
      return () => cancelAnimationFrame(id);
    }
  }, [animado]);

  function mover(delta: 1 | -1) {
    if (total <= 1) return;
    setAnimado(true);
    setPos((p) => {
      const next = p + delta;
      if (next < 0) return 0;
      if (next > total + 1) return total + 1;
      return next;
    });
  }

  function alTerminarTransicion() {
    if (total <= 1) return;
    if (pos === 0) {
      setAnimado(false);
      setPos(total);
    } else if (pos === total + 1) {
      setAnimado(false);
      setPos(1);
    }
  }

  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || total <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) >= 40) {
      mover(dx < 0 ? 1 : -1);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (total <= 1) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      mover(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      mover(1);
    }
  }

  return (
    <div
      role="region"
      aria-roledescription="carrusel"
      aria-label="Galería de Lepworking"
      tabIndex={total > 1 ? 0 : undefined}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="relative aspect-[4/3] touch-pan-y overflow-hidden rounded-3xl bg-[#0f2147] shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c3e72e]"
    >
      <div
        onTransitionEnd={alTerminarTransicion}
        className={`flex h-full w-full ${animado ? "motion-reduce:transition-none" : ""}`}
        style={{
          transform: `translateX(-${pos * 100}%)`,
          transition: animado ? "transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1)" : "none",
        }}
      >
        {pista.map((s, i) => {
          const fondo = FONDOS_PLACEHOLDER[i % FONDOS_PLACEHOLDER.length]!;
          return (
            <div key={`${i}-${s.etiqueta}`} className={`relative h-full w-full shrink-0 ${fondo}`}>
              {s.src ? (
                <Image
                  src={s.src}
                  alt={s.alt}
                  fill
                  sizes="(min-width: 1024px) 480px, 100vw"
                  className="object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center text-white">
                  <span className="rounded-full border border-[#c3e72e]/40 bg-[#c3e72e]/15 px-3 py-1 text-[10px] font-extrabold tracking-[0.2em] text-[#c3e72e] uppercase">
                    Próximamente
                  </span>
                  <p className="mt-4 text-lg font-black tracking-tight text-balance uppercase sm:text-xl">
                    {s.etiqueta}
                  </p>
                  <p className="mt-1.5 text-xs text-white/70">{s.alt}</p>
                </div>
              )}
              {s.src && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#091530]/85 via-[#091530]/40 to-transparent px-5 pt-10 pb-9">
                  <p className="text-xs font-extrabold tracking-[0.06em] text-white uppercase">
                    {s.etiqueta}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {total > 1 && (
        <>
          <button
            type="button"
            onClick={() => mover(-1)}
            aria-label="Imagen anterior"
            className="absolute top-1/2 left-3 z-10 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/20 text-white/90 ring-1 ring-white/25 backdrop-blur-sm transition hover:scale-105 hover:bg-[#c3e72e] hover:text-[#0f2147] hover:ring-[#c3e72e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c3e72e]"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => mover(1)}
            aria-label="Siguiente imagen"
            className="absolute top-1/2 right-3 z-10 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/20 text-white/90 ring-1 ring-white/25 backdrop-blur-sm transition hover:scale-105 hover:bg-[#c3e72e] hover:text-[#0f2147] hover:ring-[#c3e72e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c3e72e]"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>

          <div className="absolute inset-x-0 bottom-3.5 z-10 flex items-center justify-center gap-1.5">
            {slides.map((s, idx) => {
              const activo = idx === realIdx;
              return (
                <button
                  key={s.etiqueta}
                  type="button"
                  onClick={() => {
                    setAnimado(true);
                    setPos(idx + 1);
                  }}
                  aria-label={`Ver ficha ${idx + 1}`}
                  aria-current={activo ? "true" : undefined}
                  className={`h-1.5 cursor-pointer rounded-full transition-all ${
                    activo ? "w-6 bg-[#c3e72e]" : "w-1.5 bg-white/45 hover:bg-white/75"
                  }`}
                />
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
