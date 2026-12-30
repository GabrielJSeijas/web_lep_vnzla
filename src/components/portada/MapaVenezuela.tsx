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
  etiqueta: "arriba" | "arribaIzquierda" | "abajo" | "izquierda" | "izquierdaLejos";
  /** Ciudad y fecha corta de cada edición, para la etiqueta del punto (una sola, salvo Caracas). */
  lineas: { ciudad: string; fecha: string }[];
  detalle: string[];
  /** Parada activa: punto más grande y titilando. */
  activo: boolean;
};

const posicionEtiqueta = {
  // Nueva Esparta: desplazada a la derecha para dar aire a Caracas.
  arriba: "bottom-full left-1/2 -translate-x-1/2 ml-5 sm:ml-8 text-center mb-1",
  // Para etiquetas altas (Caracas, con dos ediciones): más a la derecha y arriba para no chocar con la costa ni pisar a Nueva Esparta.
  arribaIzquierda: "bottom-full right-1/2 translate-x-9 sm:translate-x-12 text-right mb-1 sm:mb-1.5",
  abajo: "top-full left-1/2 -translate-x-1/2 text-center mt-px",
  izquierda: "right-full top-1/2 -translate-y-1/2 text-right mr-2.5 sm:mr-3.5",
  // Solo para Zulia: aleja el texto del borde del lago de Maracaibo sin mover el punto.
  izquierdaLejos: "right-full top-1/2 -translate-y-1/2 text-right mr-7 sm:mr-11",
};

export function MapaVenezuela({ puntos }: { puntos: PuntoMapa[] }) {
  return (
    // El margen superior evita que Caracas/Nueva Esparta se monten en el título; el izquierdo da sitio a Maracaibo y San Cristóbal.
    <div className="pt-14 pr-2 pb-1 pl-16 sm:pt-10 sm:pl-24">
      <div className="relative">
        <svg viewBox={`0 0 ${ANCHO_TOTAL} ${VENEZUELA.alto}`} className="block w-full overflow-visible" role="img" aria-label="Mapa de Venezuela">
          {/* El Esequibo es parte de Venezuela: una sola silueta, con un solo contorno por fuera.
              Relleno unido (grupo con opacidad, sin costura) y contorno recortado para que no se dibuje la frontera interior. */}
          <defs>
            <mask id="mapa-ve-exterior" maskUnits="userSpaceOnUse" x="-50" y="-50" width={ANCHO_TOTAL + 100} height={VENEZUELA.alto + 100}>
              <rect x="-50" y="-50" width={ANCHO_TOTAL + 100} height={VENEZUELA.alto + 100} fill="white" />
              <path d={ESEQUIBO.d} fill="black" />
              <path d={VENEZUELA.d} fill="black" />
            </mask>
          </defs>
          <g opacity="0.7" className="fill-pie stroke-pie" strokeWidth="1" strokeLinejoin="round" vectorEffect="non-scaling-stroke">
            <path d={ESEQUIBO.d} vectorEffect="non-scaling-stroke" />
            <path d={VENEZUELA.d} vectorEffect="non-scaling-stroke" />
          </g>
          <g mask="url(#mapa-ve-exterior)" fill="none" className="stroke-lima" strokeWidth="4" strokeLinejoin="round">
            <path d={ESEQUIBO.d} vectorEffect="non-scaling-stroke" />
            <path d={VENEZUELA.d} vectorEffect="non-scaling-stroke" />
          </g>
        </svg>
        <ul>
          {puntos.map((p) => {
            const { x, y } = proyectar(VENEZUELA, p.lat, p.lng);
            return (
              <li key={p.slug} className="absolute" style={{ left: `${x * ESCALA_X}%`, top: `${y}%` }}>
                <Link
                  href={`/${p.slug}`}
                  aria-label={
                    p.activo
                      ? `Ver parada LEP ${p.estado}`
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
                      <span key={l.ciudad} className="mt-1 block first:mt-0">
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
