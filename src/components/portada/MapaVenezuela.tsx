"use client";

import Link from "next/link";
import { ESEQUIBO, proyectar, VENEZUELA } from "@/data/mapas";

/** El Esequibo se sale del cuadro original: el lienzo se ensancha lo justo para que entre completo. */
const ANCHO_TOTAL = Math.ceil(ESEQUIBO.maxX) + 4;
const ESCALA_X = VENEZUELA.ancho / ANCHO_TOTAL;

export type PuntoMapa = {
  slug: string;
  estado: string;
  ciudad: string;
  lat: number;
  lng: number;
  etiqueta: "arriba" | "abajo" | "izquierda";
  /** Fecha corta de la parada, para la etiqueta del punto. */
  fecha: string;
  detalle: string[];
  /** Parada activa: punto más grande y titilando. */
  activo: boolean;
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
        <svg viewBox={`0 0 ${ANCHO_TOTAL} ${VENEZUELA.alto}`} className="block w-full overflow-visible" role="img" aria-label="Mapa de Venezuela con la Guayana Esequiba">
          <path d={ESEQUIBO.d} className="fill-pie/45 stroke-lima/80" strokeWidth="1.6" strokeDasharray="5 4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <path d={VENEZUELA.d} className="fill-pie/70 stroke-lima" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <ul>
          {puntos.map((p) => {
            const { x, y } = proyectar(VENEZUELA, p.lat, p.lng);
            return (
              <li key={p.slug} className="absolute" style={{ left: `${x * ESCALA_X}%`, top: `${y}%` }}>
                <Link
                  href={`/${p.slug}`}
                  aria-label={`${p.estado}: ${p.ciudad}, ${p.detalle.join(" y ")}`}
                  className="group absolute -top-4 -left-4 grid size-8 place-items-center rounded-full"
                >
                  {p.activo && (
                    <span aria-hidden className="absolute size-6 rounded-full bg-lima/60 motion-safe:animate-ping" />
                  )}
                  <span
                    className={`relative rounded-full bg-lima transition group-hover:scale-125 ${
                      p.activo ? "size-5 ring-[3px] ring-blanco sm:size-6" : "size-3 sm:size-3.5"
                    }`}
                  />
                  <span className={`absolute text-[9px] leading-tight whitespace-nowrap sm:text-[11px] ${posicionEtiqueta[p.etiqueta]}`}>
                    <span className="block text-[8px] tracking-wide text-blanco/80 uppercase sm:text-[10px]">{p.estado}</span>
                    <span className="block font-bold text-blanco">{p.ciudad}</span>
                    <span className="block text-lima">{p.fecha}</span>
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
