import Link from "next/link";
import { Boton } from "@/components/Boton";
import { ESEQUIBO, VENEZUELA, VENEZUELA_UNIDA } from "@/data/mapas";

const ANCHO_MAPA = Math.ceil(ESEQUIBO.maxX) + 4;

/** Vista 404 oficial LEP (Opción 3: «Fuera del circuito» con mapa oficial Venezuela + Esequibo). */
export function VistaNoEncontrada() {
  return (
    <section className="relative isolate flex min-h-[calc(100svh-80px)] items-center overflow-hidden bg-gradient-to-br from-[#071026] via-[#132668] to-[#1a3e9e] text-blanco">
      {/* Planos diagonales y malla de puntos (mismo lenguaje visual del Heroe y /[estado]) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <svg viewBox="0 0 1440 600" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <pattern id="puntos404" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.15" fill="#ffffff" fillOpacity="0.12" />
            </pattern>
          </defs>
          <polygon points="860,0 1440,0 1440,600 640,600" fill="#1e45ae" fillOpacity="0.24" />
          <polygon points="1120,0 1440,0 1440,600 900,600" fill="#091530" fillOpacity="0.45" />
          <line x1="858" y1="0" x2="638" y2="600" stroke="#ffffff" strokeOpacity="0.1" strokeWidth="1.4" />
          <rect x="1080" y="0" width="360" height="600" fill="url(#puntos404)" />
        </svg>
      </div>

      <div className="contenedor-estado relative z-10 grid items-center gap-10 py-16 md:grid-cols-[minmax(0,1fr)_auto] md:gap-14 lg:py-20">
        {/* Columna izquierda: texto y CTAs */}
        <div className="max-w-xl text-left">
          <p className="t-antetitulo text-[#c3e72e]">Error 404</p>
          <h1 className="mt-3 font-display text-4xl leading-[1.03] font-black tracking-tight text-white uppercase sm:text-5xl lg:text-6xl">
            Fuera del circuito
          </h1>
          <p className="mt-4 text-base leading-relaxed text-white/80 sm:text-lg">
            Esta ruta no corresponde a ninguna parada activa de la LEP. Vuelve al inicio o explora el mapa de paradas.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Boton href="/#temporada">Ver mapa de paradas</Boton>
            <Link
              href="/"
              className="t-boton inline-flex min-h-11 items-center justify-center rounded-full border border-white/40 px-6 text-[13px] text-white transition hover:border-white hover:bg-white/10"
            >
              Volver al inicio
            </Link>
          </div>
        </div>

        {/* Columna derecha: mapa oficial Venezuela + Esequibo con anillo vacío «fuera del circuito» */}
        <div
          aria-hidden
          className="relative mx-auto w-[280px] shrink-0 sm:w-[340px] md:mx-0 md:w-[380px] lg:w-[430px]"
        >
          <svg
            viewBox={`0 0 ${ANCHO_MAPA} ${VENEZUELA.alto}`}
            className="block h-auto w-full overflow-visible"
            fill="none"
          >
            <path
              d={VENEZUELA_UNIDA}
              className="fill-[#071026]/55 stroke-[#c3e72e]/85"
              strokeWidth="1.8"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Anillo punteado vacío fuera de la frontera simbolizando ruta inexistente */}
          <span className="pointer-events-none absolute -top-2 -right-2 grid size-14 place-items-center sm:-top-3 sm:-right-3 sm:size-16">
            <span className="absolute inset-0 rounded-full border-2 border-dashed border-[#c3e72e]/65 motion-safe:animate-[spin_18s_linear_infinite]" />
            <span className="size-2.5 rounded-full bg-[#c3e72e]/80 ring-4 ring-[#c3e72e]/20" />
          </span>
        </div>
      </div>
    </section>
  );
}
