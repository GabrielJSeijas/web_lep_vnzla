import { MapaEspana } from "./MapaEspana";

/** Banderas pequeñas (Venezuela y España) para que se entienda contra quién se juega. */
function Bandera({ pais }: { pais: "ve" | "es" }) {
  return pais === "ve" ? (
    <svg viewBox="0 0 24 16" role="img" aria-label="Bandera de Venezuela" className="inline-block h-4 w-6 rounded-[2px] align-[-2px] shadow-sm">
      <rect width="24" height="5.34" fill="#ffcc00" />
      <rect y="5.33" width="24" height="5.34" fill="#00247d" />
      <rect y="10.66" width="24" height="5.34" fill="#cf142b" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = Math.PI * (0.18 + (0.64 * i) / 7);
        return <circle key={i} cx={12 - Math.cos(a) * 5.2} cy={10.4 - Math.sin(a) * 3.4} r="0.55" fill="#fff" />;
      })}
    </svg>
  ) : (
    <svg viewBox="0 0 24 16" role="img" aria-label="Bandera de España" className="inline-block h-4 w-6 rounded-[2px] align-[-2px] shadow-sm">
      <rect width="24" height="16" fill="#aa151b" />
      <rect y="4" width="24" height="8" fill="#f1bf00" />
    </svg>
  );
}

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
          <h2 className="t-seccion leading-[1.08]! text-[#0f2147]">Intercambio internacional | España</h2>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-extrabold text-[#0f2147]">
            <Bandera pais="ve" /> LEP Venezuela vs. <Bandera pais="es" /> Liga Empresarial de España
          </p>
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
          <div className="relative z-10 w-full">
            <MapaEspana />
          </div>
        </div>
      </div>
    </section>
  );
}
