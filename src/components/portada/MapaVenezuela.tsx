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
  etiqueta: "arriba" | "arribaIzquierda" | "abajo" | "izquierda";
  /** Ciudad y fecha corta de cada edición, para la etiqueta del punto (una sola, salvo Caracas). */
  lineas: { ciudad: string; fecha: string }[];
  detalle: string[];
  /** Parada activa: punto más grande y titilando. */
  activo: boolean;
};

const posicionEtiqueta = {
  arriba: "bottom-full left-1/2 -translate-x-1/2 text-center mb-px",
  // Para etiquetas altas (Caracas, con dos ediciones): crece hacia la izquierda y no pisa a Nueva Esparta.
  arribaIzquierda: "bottom-full right-1/2 translate-x-3 text-right mb-px",
  abajo: "top-full left-1/2 -translate-x-1/2 text-center mt-px",
  izquierda: "right-full top-1/2 -translate-y-1/2 text-right mr-px",
};

export function MapaVenezuela({ puntos }: { puntos: PuntoMapa[] }) {
  return (
    // El margen izquierdo deja sitio a los nombres de Maracaibo y San Cristóbal.
    <div className="pt-14 pr-2 pb-1 pl-9 sm:pt-6 sm:pl-14">
      <div className="relative">
        <svg viewBox={`0 0 ${ANCHO_TOTAL} ${VENEZUELA.alto}`} className="block w-full overflow-visible" role="img" aria-label="Mapa de Venezuela con la Guayana Esequiba">
          <path d={ESEQUIBO.d} className="fill-pie/45 stroke-lima/80" strokeWidth="1.6" strokeDasharray="5 4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <path d={VENEZUELA.d} className="fill-pie/70 stroke-lima" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {/* Línea punteada del punto activo hacia la tarjeta de la derecha; solo con las columnas lado a lado. */}
        {puntos.filter((p) => p.activo).map((p) => {
          const { x, y } = proyectar(VENEZUELA, p.lat, p.lng);
          return (
            <span
              key={`linea-${p.slug}`}
              aria-hidden
              className="pointer-events-none absolute hidden h-0 border-t-2 border-dashed border-lima/70 lg:block"
              style={{ left: `${x * ESCALA_X}%`, top: `${y}%`, right: "-2.5rem" }}
            />
          );
        })}
        <ul>
          {puntos.map((p) => {
            const { x, y } = proyectar(VENEZUELA, p.lat, p.lng);
            return (
              <li key={p.slug} className="absolute" style={{ left: `${x * ESCALA_X}%`, top: `${y}%` }}>
                <Link
                  href={p.activo ? `/inscripcion?estado=${p.slug}` : `/${p.slug}`}
                  aria-label={
                    p.activo
                      ? `Inscribirse en LEP ${p.estado}`
                      : `${p.estado}: ${p.lineas.map((l) => `${l.ciudad}, ${l.fecha}`).join(" y ")}`
                  }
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
                    {p.lineas.map((l) => (
                      <span key={l.ciudad} className="block">
                        <span className="block font-bold text-blanco">{l.ciudad}</span>
                        <span className="block text-lima">{l.fecha}</span>
                      </span>
                    ))}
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
