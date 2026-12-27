import { MapaEspana } from "./MapaEspana";

export function Intercambio() {
  return (
    <section
      id="intercambio"
      className="relative isolate overflow-hidden border-t border-[#0f2147]/10 bg-gradient-to-r from-[#95b50d] via-[#a8cc12] to-[#c3e72e] text-[#0f2147]"
    >
      {/* Fondo con plano diagonal + trazo curvo de ruta aérea */}
      <svg
        aria-hidden
        viewBox="0 0 1440 420"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <polygon points="940,0 1440,0 1440,420 790,420" fill="#0f2147" fillOpacity="0.07" />
        <line x1="940" y1="0" x2="790" y2="420" stroke="#0f2147" strokeOpacity="0.14" strokeWidth="1.2" />
        {/* Ruta aérea sutil Venezuela → España */}
        <path
          d="M-40 310 Q 520 35, 1140 165"
          stroke="#0f2147"
          strokeOpacity="0.24"
          strokeWidth="1.5"
          strokeDasharray="6 8"
        />
        <circle cx="1140" cy="165" r="3" fill="#0f2147" fillOpacity="0.45" />
        <defs>
          <pattern id="puntosIntercambio" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="#0f2147" fillOpacity="0.12" />
          </pattern>
        </defs>
        <polygon points="0,0 320,0 180,420 0,420" fill="url(#puntosIntercambio)" />
      </svg>

      <div className="contenedor grid items-center gap-10 py-14 md:grid-cols-[1fr_auto] md:gap-14 md:py-16">
        <div>
          <p className="t-antetitulo text-[#0f2147]/80">Intercambio internacional</p>
          <h2 className="t-seccion mt-3 leading-[1.08]! text-[#0f2147]">
            La selección LEP viaja a España
          </h2>
          <p className="t-texto mt-4 max-w-[560px] text-[#0f2147]/80">
            Madrid y Mallorca. Se juega en 6.ª y Master 45. La selección, los costos y la agenda se anuncian el 1 de junio.
          </p>
        </div>

        {/* Escenario visual del mapa de España (sin bloque) */}
        <div className="relative mx-auto flex w-full max-w-[260px] items-center justify-center py-2 md:mx-0">
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-6 rounded-full bg-[radial-gradient(circle_at_50%_50%,rgba(22,41,110,0.12)_0%,transparent_70%)] blur-xl"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -right-12 -bottom-10 select-none text-6xl font-black tracking-tight text-transparent opacity-15"
            style={{ WebkitTextStroke: "1.5px #0f2147" }}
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
