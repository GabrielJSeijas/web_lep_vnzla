import Link from "next/link";
import { FORMATOS } from "@/lib/formatos";
import { CALENDARIO_FORMATO, lineaBCV, type Formato } from "@/lib/formato";
import { getCategorias } from "@/server/queries/catalogos";

function costoSinTodoIncluido(formato: Formato, precioJugador: number): string {
  return formato === "CARACAS"
    ? `${precioJugador} $ + IVA por jugador`
    : `${precioJugador} $ por jugador`;
}

export async function BasesCompeticion({ titulo = "h2" }: { titulo?: "h1" | "h2" }) {
  const categorias = await getCategorias();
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
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-black">
              {categorias.map((c) => (
                <span key={c.id} className="border-b-2 border-[#c3e72e] pb-0.5 text-[#16296e]">
                  {c.nombre}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-black tracking-[0.18em] text-[#16296e] uppercase">
              02 · Regla de cada partido
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#3d4c75]">
              <strong className="text-[#16296e]">Caracas:</strong> 3 partidos por serie, cada partido a 2 sets + supertie a 10 pts si empatan en sets.{" "}
              <strong className="text-[#16296e]">Regiones:</strong> 2 partidos por serie (2 sets + supertie) y, en empate 1–1, un supertie de desempate define al ganador de la serie.
            </p>
          </div>
        </div>

        {/* Bloque protagonista de Facturación + CTA */}
        <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-2xl bg-gradient-to-r from-[#0f2147] via-[#16296e] to-[#1e45ae] px-7 py-8 text-white shadow-[0_18px_44px_-18px_rgba(15,33,71,0.45)] sm:flex-row sm:items-center sm:px-10">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#c3e72e]" aria-hidden />
              <p className="text-xs font-black tracking-[0.22em] text-[#c3e72e] uppercase">
                Facturación empresarial
              </p>
            </div>
            <p className="mt-2 text-xl font-black leading-snug sm:text-2xl">
              {lineaBCV}.
            </p>
            <p className="mt-1.5 text-sm text-white/75">
              Ideal para departamentos de RR. HH., marketing y bienestar corporativo.
            </p>
          </div>

          <Link
            href="/inscripcion"
            className="inline-flex h-12 shrink-0 items-center justify-center rounded-xl bg-[#c3e72e] px-6 text-xs font-black tracking-[0.08em] text-[#0f2147] uppercase shadow-sm transition hover:bg-[#d2f542]"
          >
            Inscribe a tu equipo →
          </Link>
        </div>
      </div>
    </section>
  );
}
