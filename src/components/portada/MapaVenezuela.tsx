"use client";

import Link from "next/link";
import { proyectar, VENEZUELA } from "@/data/mapas";

export type PuntoMapa = {
  slug: string;
  estado: string;
  ciudad: string;
  lat: number;
  lng: number;
  etiqueta: "arriba" | "abajo" | "izquierda";
  resumen: string;
  detalle: string[];
  destacado: boolean;
};

const posicionEtiqueta = {
  arriba: "bottom-full left-1/2 -translate-x-1/2 text-center mb-px",
  abajo: "top-full left-1/2 -translate-x-1/2 text-center mt-px",
  izquierda: "right-full top-1/2 -translate-y-1/2 text-right mr-px",
};

export function MapaVenezuela({ puntos }: { puntos: PuntoMapa[] }) {
  return (
    // El margen izquierdo deja sitio a los nombres de Maracaibo y San Cristóbal.
    <div className="pt-7 pr-2 pb-3 pl-9 sm:pl-14">
      <div className="relative">
        <svg viewBox={`0 0 ${VENEZUELA.ancho} ${VENEZUELA.alto}`} className="block w-full overflow-visible" aria-hidden>
          <path d={VENEZUELA.d} className="fill-real/70 stroke-lima" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <ul>
          {puntos.map((p) => {
            const { x, y } = proyectar(VENEZUELA, p.lat, p.lng);
            return (
              <li key={p.slug} className="absolute" style={{ left: `${x}%`, top: `${y}%` }}>
                <Link
                  href={`/${p.slug}`}
                  aria-label={`${p.estado}: ${p.ciudad}, ${p.detalle.join(" y ")}`}
                  className="group absolute -top-4 -left-4 grid size-8 place-items-center rounded-full"
                >
                  <span
                    className={`rounded-full bg-lima transition group-hover:scale-125 ${
                      p.destacado ? "size-4 ring-2 ring-blanco" : "size-3 sm:size-3.5"
                    }`}
                  />
                  <span className={`absolute text-[9px] leading-tight whitespace-nowrap sm:text-[11px] ${posicionEtiqueta[p.etiqueta]}`}>
                    <span className="block font-bold text-blanco">{p.ciudad}</span>
                    <span className="block text-lima">{p.resumen}</span>
                  </span>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-6 hidden -translate-x-1/2 rounded-lg bg-blanco px-3 py-2 text-center text-xs whitespace-nowrap text-marino shadow-lg group-hover:block group-focus-visible:block [@media(hover:none)]:hidden!"
                  >
                    <span className="block font-extrabold">{p.ciudad}</span>
                    {p.detalle.map((d) => (
                      <span key={d} className="block">{d}</span>
                    ))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
