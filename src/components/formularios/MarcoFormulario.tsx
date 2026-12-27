import Link from "next/link";
import type { ReactNode } from "react";

export function MarcoFormulario({
  antetitulo,
  titulo,
  descripcion,
  children,
}: {
  antetitulo: string;
  titulo: string;
  descripcion: string;
  children: ReactNode;
}) {
  return (
    <div className="relative isolate min-h-[calc(100svh-76px)] overflow-hidden bg-gradient-to-br from-[#071026] via-[#132668] to-[#1a3e9e] py-12 pb-20 sm:py-16">
      <svg
        aria-hidden
        viewBox="0 0 1440 1200"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <polygon points="880,0 1440,0 1440,1200 560,1200" fill="#1e45ae" fillOpacity="0.25" />
        <polygon points="1120,0 1440,0 1440,1200 840,1200" fill="#091530" fillOpacity="0.48" />
        <line x1="878" y1="0" x2="558" y2="1200" stroke="#ffffff" strokeOpacity="0.1" strokeWidth="1.5" />
        <defs>
          <pattern id="puntosMarcoForm" width="26" height="26" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="#ffffff" fillOpacity="0.12" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="420" height="600" fill="url(#puntosMarcoForm)" />
      </svg>

      <div className="mx-auto max-w-[820px] px-4 sm:px-6">
        <div className="mb-8 text-center text-white">
          <Link
            href="/"
            className="mb-4 inline-block text-xs font-bold tracking-[0.14em] text-white/65 uppercase transition hover:text-[#c3e72e]"
          >
            ← Volver al inicio
          </Link>
          <p className="text-xs font-black tracking-[0.22em] text-[#c3e72e] uppercase">
            {antetitulo}
          </p>
          <h1 className="mt-2 text-3xl font-black uppercase sm:text-5xl">
            {titulo}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/75 sm:text-base">
            {descripcion}
          </p>
        </div>

        <section className="sobre-claro rounded-3xl bg-white p-6 shadow-[0_28px_80px_-18px_rgba(0,0,0,0.5)] ring-1 ring-white/20 sm:p-10">
          {children}
        </section>
      </div>
    </div>
  );
}
