import { MapaEspana } from "./MapaEspana";

export function Intercambio() {
  return (
    <section
      id="intercambio"
      className="relative isolate overflow-hidden border-t border-white/10 bg-gradient-to-r from-[#0d1c4a] via-[#16296e] to-[#1e45ae] text-blanco"
    >
      {/* Fondo con plano diagonal + trazo curvo de ruta aérea */}
      <svg
        aria-hidden
        viewBox="0 0 1440 420"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <polygon points="940,0 1440,0 1440,420 790,420" fill="#091530" fillOpacity="0.45" />
        <line x1="940" y1="0" x2="790" y2="420" stroke="#ffffff" strokeOpacity="0.1" strokeWidth="1.2" />
        {/* Ruta aérea sutil Venezuela → España */}
        <path
          d="M-40 310 Q 520 35, 1140 165"
          stroke="#ffffff"
          strokeOpacity="0.18"
          strokeWidth="1.5"
          strokeDasharray="6 8"
        />
        <circle cx="1140" cy="165" r="3" fill="#c3e72e" fillOpacity="0.5" />
        <defs>
          <pattern id="puntosIntercambio" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.1" fill="#ffffff" fillOpacity="0.12" />
          </pattern>
        </defs>
        <polygon points="0,0 320,0 180,420 0,420" fill="url(#puntosIntercambio)" />
      </svg>

      <div className="contenedor grid items-center gap-10 py-14 md:grid-cols-[1fr_auto] md:gap-14 md:py-16">
        <div>
          <p className="t-antetitulo text-lima">Intercambio internacional</p>
          <h2 className="t-seccion mt-3 leading-[1.08]!">
            La selección LEP viaja a España
          </h2>
          {/* TODO(copy): confirmar con Tony el texto y la fecha de la selección (D-13); la agenda se anuncia más adelante. */}
          <p className="t-texto mt-4 max-w-[560px] text-blanco/80">
            Madrid y Mallorca. La selección, los costos y la agenda se anunciarán
            más adelante.
          </p>

          <dl className="mt-7 flex flex-wrap gap-3">
            <div className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 backdrop-blur-sm">
              <dt className="text-[10px] font-bold tracking-[0.18em] text-white/60 uppercase">
                Destinos
              </dt>
              <dd className="mt-0.5 text-sm font-black text-white">
                Madrid · Mallorca
              </dd>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 backdrop-blur-sm">
              <dt className="text-[10px] font-bold tracking-[0.18em] text-white/60 uppercase">
                Categorías
              </dt>
              <dd className="mt-0.5 text-sm font-black text-white">
                6.ª · Master 45
              </dd>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 backdrop-blur-sm">
              <dt className="text-[10px] font-bold tracking-[0.18em] text-white/60 uppercase">
                Convocatoria
              </dt>
              <dd className="mt-0.5 flex items-center gap-2 text-sm font-black text-white">
                <span className="h-2 w-2 rounded-full bg-[#c3e72e]" aria-hidden />
                Próximamente
              </dd>
            </div>
          </dl>
        </div>

        {/* Escenario visual del mapa de España */}
        <div className="relative mx-auto flex w-full max-w-[280px] items-center justify-center rounded-3xl border border-white/15 bg-white/[0.05] px-7 py-8 shadow-[0_18px_48px_-16px_rgba(0,0,0,0.45)] backdrop-blur-sm md:mx-0">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-3xl bg-[radial-gradient(circle_at_50%_50%,rgba(195,231,46,0.12)_0%,transparent_70%)]"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-3 right-3 select-none text-6xl font-black tracking-tight text-transparent opacity-15"
            style={{ WebkitTextStroke: "1.5px #ffffff" }}
          >
            ESP
          </span>
          <div className="relative z-10 w-full">
            <MapaEspana />
          </div>
        </div>
      </div>
    </section>
  );
}
