import Link from "next/link";
import { FORMATOS } from "@/lib/formatos";
import { CALENDARIO_FORMATO, lineaBCV, type Formato } from "@/lib/formato";

const CATEGORIAS_OFICIALES = [
  { nombre: "7ma", rama: "Masculino" },
  { nombre: "6ta", rama: "Masculino" },
  { nombre: "Suma 11", rama: "Masculino" },
  { nombre: "Máster 45", rama: "Masculino" },
] as const;

function costoSinTodoIncluido(formato: Formato, precioJugador: number): string {
  return formato === "CARACAS"
    ? `${precioJugador} $ + IVA por jugador`
    : `${precioJugador} $ por jugador`;
}

export async function BasesCompeticion({ titulo = "h2" }: { titulo?: "h1" | "h2" }) {
  const Titulo = titulo;

  return (
    <section
      id="bases"
      className="sobre-claro relative isolate min-h-[85vh] overflow-hidden bg-[#f2f4f9] py-14 sm:py-20"
    >
      {/* Fondo editorial sutil: puntos, halos suaves y marca de agua */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage: "radial-gradient(rgba(22,41,110,0.09) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="absolute -top-24 -right-24 size-[460px] rounded-full bg-[#1e45ae]/[0.08] blur-[110px]" />
        <div className="absolute bottom-0 -left-24 size-[420px] rounded-full bg-[#c3e72e]/[0.14] blur-[110px]" />
        <svg
          viewBox="0 0 1440 900"
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <polygon points="1040,0 1440,0 1440,900 820,900" fill="#16296e" fillOpacity="0.03" />
          <line x1="1040" y1="0" x2="820" y2="900" stroke="#16296e" strokeOpacity="0.08" strokeWidth="1.2" />
        </svg>
        <span
          className="absolute top-6 right-6 select-none text-[180px] leading-none font-black tracking-tight text-transparent opacity-[0.06] sm:text-[260px]"
          style={{ WebkitTextStroke: "2px #16296e" }}
        >
          LEP
        </span>
      </div>

      <div className="contenedor-estado">
        <div className="max-w-2xl">
          <p className="text-xs font-black tracking-[0.22em] text-[#a8cc12] uppercase">
            Temporada 2027
          </p>
          <Titulo className="mt-2 text-4xl font-black tracking-tight text-[#16296e] uppercase sm:text-6xl">
            Fórmula LEP
          </Titulo>
          <p className="mt-4 text-lg leading-relaxed text-[#3d4c75]">
            Dos formatos claros. Sin letra pequeña. Elige el ritmo de tu ciudad y prepara a tu equipo.
          </p>
        </div>

        {/* Dos bloques abiertos con línea superior y cifras protagonistas */}
        <div className="mt-14 grid gap-12 lg:grid-cols-2 lg:gap-16">
          {(Object.keys(FORMATOS) as Formato[]).map((f) => {
            const d = FORMATOS[f];
            const c = CALENDARIO_FORMATO[f];
            const esCaracas = f === "CARACAS";
            const partidosPorSerie = esCaracas ? 3 : 2;
            const reglaSerie = esCaracas
              ? "3 partidos por serie. Cada partido a 2 sets + supertie a 10 pts."
              : "2 partidos por serie (a 2 sets + supertie). Si empatan 1–1, define un supertie de desempate.";

            return (
              <div
                key={f}
                className={`border-t-4 pt-7 ${esCaracas ? "border-[#c3e72e]" : "border-[#16296e]"}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <h3 className="text-2xl font-black text-[#16296e] uppercase">
                    {c.nombre}
                  </h3>
                  <span className="text-xs font-bold tracking-[0.16em] text-[#5b677c] uppercase">
                    {c.horario}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#5b677c]">
                  {c.dias} · {partidosPorSerie} partidos por serie
                </p>

                <div className="mt-7 grid grid-cols-3 gap-4 border-y border-[#16296e]/12 py-6">
                  <div>
                    <p className="text-4xl font-black leading-none text-[#16296e] tabular-nums sm:text-5xl">
                      {d.minimoJugadores}
                    </p>
                    <p className="mt-2 text-xs font-bold text-[#5b677c]">mín. jugadores</p>
                  </div>
                  <div>
                    <p className="text-4xl font-black leading-none text-[#16296e] tabular-nums sm:text-5xl">
                      {d.partidosGarantizados}
                    </p>
                    <p className="mt-2 text-xs font-bold text-[#5b677c]">garantizados</p>
                  </div>
                  <div>
                    <p className="text-4xl font-black leading-none text-[#16296e] tabular-nums sm:text-5xl">
                      ${d.precioJugador}
                    </p>
                    <p className="mt-2 text-xs font-bold text-[#5b677c]">por jugador</p>
                  </div>
                </div>

                <div className="mt-5 space-y-2 text-sm leading-relaxed text-[#3d4c75]">
                  <p>
                    <strong className="text-[#16296e]">Formato de serie:</strong>{" "}
                    {reglaSerie}
                  </p>
                  <p>
                    +{d.partidosFinal} partidos si llegas a la final.{" "}
                    <strong className="text-[#16296e]">
                      {costoSinTodoIncluido(f, d.precioJugador)}, mínimo {d.minimoEquipo} $ por equipo.
                    </strong>
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Categorías y detalle de juego */}
        <div className="mt-14 grid gap-10 border-t border-[#16296e]/12 pt-10 md:grid-cols-2">
          <div>
            <p className="text-xs font-black tracking-[0.18em] text-[#16296e] uppercase">
              01 · Categorías oficiales
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-3">
              {CATEGORIAS_OFICIALES.map((c) => (
                <li
                  key={c.nombre}
                  className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-[#0f2147] to-[#16296e] px-4 py-3 text-white shadow-sm"
                >
                  <span className="text-lg font-black leading-tight tracking-tight text-white">
                    {c.nombre}
                  </span>
                  <span className="mt-1.5 flex items-center gap-1.5 text-[10px] font-black tracking-[0.18em] text-[#c3e72e] uppercase">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#c3e72e]" aria-hidden />
                    {c.rama}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-black tracking-[0.18em] text-[#16296e] uppercase">
              02 · Regla de cada partido
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#3d4c75]">
              <strong className="text-[#16296e]">Caracas:</strong> 3 partidos por serie, cada partido a 2 sets + supertie.{" "}
              <strong className="text-[#16296e]">Regiones:</strong> 2 partidos por serie, cada partido a 2 sets + supertie y en caso de empate, un supertie define al ganador de la serie.
            </p>
          </div>
        </div>

        {/* Bloque protagonista de Facturación en verde lima LEP */}
        <div className="relative isolate mt-12 overflow-hidden rounded-2xl bg-gradient-to-br from-[#95b50d] via-[#a8cc12] to-[#c3e72e] text-[#0f2147] shadow-[0_20px_48px_-18px_rgba(15,33,71,0.35)]">
          {/* Fondo con planos diagonales, puntos y SVG de factura a escala completa */}
          <svg
            aria-hidden
            viewBox="0 0 1100 320"
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
          >
            <polygon points="720,0 1100,0 1100,320 560,320" fill="#0f2147" fillOpacity="0.08" />
            <line x1="720" y1="0" x2="560" y2="320" stroke="#0f2147" strokeOpacity="0.14" strokeWidth="1.5" />
            <defs>
              <pattern id="puntosFactVerde" width="22" height="22" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.2" fill="#0f2147" fillOpacity="0.13" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="320" height="320" fill="url(#puntosFactVerde)" />
            {/* Silueta monumental del ícono de factura ocupando todo el bloque */}
            <g
              transform="translate(760 -40) rotate(12)"
              stroke="#0f2147"
              strokeOpacity="0.12"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M56 12H18a14 14 0 0 0-14 14v272a14 14 0 0 0 14 14h224a14 14 0 0 0 14-14V88Z" fill="#0f2147" fillOpacity="0.04" />
              <path d="M56 12v76h200" />
              <path d="M52 150h152" />
              <path d="M52 196h120" />
              <path d="M52 242h84" />
            </g>
          </svg>

          <div className="relative z-10 p-7 sm:p-9">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-2 rounded-md bg-[#0f2147] px-3 py-1 text-xs font-black tracking-[0.2em] text-[#c3e72e] uppercase">
                  <span className="h-2 w-2 rounded-full bg-[#c3e72e]" aria-hidden />
                  03 · Facturación
                </span>
                <p className="mt-3 text-2xl font-black leading-tight text-[#0f2147] sm:text-3xl">
                  {lineaBCV}.
                </p>
              </div>

              <Link
                href="/inscripcion"
                className="inline-flex h-12 shrink-0 items-center justify-center rounded-xl bg-[#0f2147] px-6 text-xs font-black tracking-[0.08em] text-[#c3e72e] uppercase shadow-md transition hover:bg-[#1e45ae] hover:text-white"
              >
                Inscribe a tu equipo →
              </Link>
            </div>

            {/* Fila estructurada en 3 columnas (titular / moneda / referencia) */}
            <dl className="mt-7 grid gap-4 border-t border-[#0f2147]/20 pt-5 sm:grid-cols-3 sm:gap-0">
              <div className="sm:pr-6">
                <dt className="text-[10.5px] font-black tracking-[0.18em] text-[#0f2147]/65 uppercase">
                  Titular
                </dt>
                <dd className="mt-0.5 text-base font-black text-[#0f2147]">
                  Factura empresarial
                </dd>
              </div>
              <div className="sm:border-l sm:border-[#0f2147]/20 sm:px-6">
                <dt className="text-[10.5px] font-black tracking-[0.18em] text-[#0f2147]/65 uppercase">
                  Moneda
                </dt>
                <dd className="mt-0.5 text-base font-black text-[#0f2147]">
                  Bolívares (VES)
                </dd>
              </div>
              <div className="sm:border-l sm:border-[#0f2147]/20 sm:pl-6">
                <dt className="text-[10.5px] font-black tracking-[0.18em] text-[#0f2147]/65 uppercase">
                  Referencia
                </dt>
                <dd className="mt-0.5 flex items-center gap-2 text-base font-black text-[#0f2147]">
                  <span className="h-2 w-2 rounded-full bg-[#0f2147]" aria-hidden />
                  Tasa oficial BCV
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
