import { CIUDADES_ESPANA } from "@/data/ciudades";
import { ESPANA, proyectar } from "@/data/mapas";

export function MapaEspana() {
  return (
    <div className="relative w-full max-w-[224px]" role="img" aria-label="Mapa de España con Madrid y Mallorca">
      <svg viewBox={`0 0 ${ESPANA.ancho} ${ESPANA.alto}`} className="block w-full overflow-visible" aria-hidden>
        <path d={ESPANA.d} className="fill-marino/60 stroke-lima" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {CIUDADES_ESPANA.map((c) => {
        const { x, y } = proyectar(ESPANA, c.lat, c.lng);
        return (
          <span key={c.nombre} aria-hidden className="absolute" style={{ left: `${x}%`, top: `${y}%` }}>
            <span className="absolute -top-1.5 -left-1.5 size-3 rounded-full bg-lima ring-1 ring-marino" />
            <span
              className={`absolute text-[11px] font-bold whitespace-nowrap ${
                c.etiqueta === "arriba"
                  ? "bottom-2 left-0 -translate-x-1/2"
                  : "-top-2 right-3 rounded bg-real/80 px-1"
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
