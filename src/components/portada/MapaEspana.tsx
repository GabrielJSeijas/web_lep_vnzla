import { CIUDADES_ESPANA } from "@/data/ciudades";
import { ESPANA, proyectar } from "@/data/mapas";

export function MapaEspana() {
  return (
    <div className="relative w-full max-w-[224px]" role="img" aria-label="Mapa de España con Madrid y Mallorca">
      <svg viewBox={`0 0 ${ESPANA.ancho} ${ESPANA.alto}`} className="block w-full overflow-visible" aria-hidden>
        <path d={ESPANA.d} className="fill-[#16296e]/15 stroke-[#16296e]" strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {CIUDADES_ESPANA.map((c) => {
        const { x, y } = proyectar(ESPANA, c.lat, c.lng);
        return (
          <span key={c.nombre} aria-hidden className="absolute" style={{ left: `${x}%`, top: `${y}%` }}>
            <span className="absolute -top-1.5 -left-1.5 size-3 rounded-full bg-[#16296e] ring-2 ring-white/80" />
            <span
              className={`absolute text-[11px] font-black whitespace-nowrap text-[#0f2147] ${
                c.etiqueta === "arriba"
                  ? "bottom-2 left-0 -translate-x-1/2"
                  : "-top-2 left-3"
              }`}
            >
              {c.nombre}
            </span>
          </span>
        );
      })}
    </div>
  );
}
