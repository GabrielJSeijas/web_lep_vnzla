import Link from "next/link";
import { FORMATOS } from "@/lib/formatos";
import { CALENDARIO_FORMATO, enPalabras, lineaBCV, precioPorJugador, type Formato } from "@/lib/formato";
import { getCategorias } from "@/server/queries/catalogos";

/**
 * Bases de la competición. Solo datos ya definidos (formatos, horarios, mínimos,
 * categorías, formato de partido y facturación). Sin puntos ni desempates.
 * TODO(copy): confirmar con Andrea/Tony
 */
export async function BasesCompeticion({ titulo = "h2" }: { titulo?: "h1" | "h2" }) {
  const categorias = await getCategorias();
  const Titulo = titulo;
  const esPagina = titulo === "h1";

  return (
    <div id="bases" className="bg-[#f2f4f9]">
      {/* Encabezado diagonal marino en la página /bases */}
      {esPagina ? (
        <header className="relative isolate overflow-hidden bg-gradient-to-br from-[#071026] via-[#132668] to-[#1a3e9e] py-12 text-white sm:py-16">
          <svg
            aria-hidden
            viewBox="0 0 1440 340"
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
          >
            <polygon points="940,0 1440,0 1440,340 760,340" fill="#091530" fillOpacity="0.48" />
            <line x1="940" y1="0" x2="760" y2="340" stroke="#ffffff" strokeOpacity="0.1" strokeWidth="1.2" />
            <defs>
              <pattern id="puntosBases" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.1" fill="#ffffff" fillOpacity="0.12" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="320" height="340" fill="url(#puntosBases)" />
          </svg>

          <div className="contenedor-estado">
            <Link
              href="/"
              className="mb-4 inline-block text-xs font-bold tracking-[0.14em] text-white/65 uppercase transition hover:text-[#c3e72e]"
            >
              ← Volver al inicio
            </Link>
            <p className="text-xs font-black tracking-[0.22em] text-[#c3e72e] uppercase">
              Temporada 2027 · Formatos y reglas
            </p>
            <Titulo className="mt-2 text-3xl font-black uppercase sm:text-5xl">
              Fórmula LEP
            </Titulo>
            <p className="mt-3 max-w-2xl text-sm text-white/80 sm:text-base">
              Así se juega la Liga Empresarial de Pádel en la temporada 2027: dos formatos claros según tu ciudad, categorías oficiales y facturación transparente.
            </p>
          </div>
        </header>
      ) : (
        <div className="contenedor-estado pt-16">
          <p className="text-xs font-black tracking-[0.22em] text-[#a8cc12] uppercase">
            Temporada 2027
          </p>
          <Titulo className="t-seccion mt-2 text-[#16296e]">Fórmula LEP</Titulo>
          <p className="t-texto mt-3 max-w-2xl text-[#3d4c75]">
            Así se juega la LEP en la temporada 2027.
          </p>
        </div>
      )}

      <section className="sobre-claro py-12 sm:py-16">
        <div className="contenedor-estado space-y-10">
          {/* Nivel 1: Comparativa de formatos */}
          <div className="grid gap-6 md:grid-cols-2">
            {(Object.keys(FORMATOS) as Formato[]).map((f) => {
              const d = FORMATOS[f];
              const c = CALENDARIO_FORMATO[f];
              const esCaracas = f === "CARACAS";

              return (
                <article
                  key={f}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_14px_38px_-22px_rgba(15,33,71,0.22)]"
                >
                  <div
                    className={`px-6 py-5 text-white ${
                      esCaracas
                        ? "bg-gradient-to-r from-[#0f2147] via-[#16296e] to-[#1e45ae]"
                        : "bg-[#16296e]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2.5 text-xl font-black uppercase tracking-wide">
                        <span className="h-4 w-1 rounded-full bg-[#c3e72e]" aria-hidden />
                        {c.nombre}
                      </h3>
                      <span className="rounded-full bg-[#c3e72e] px-2.5 py-0.5 text-[10px] font-black tracking-wider text-[#0f2147] uppercase">
                        {esCaracas ? "7 sábados" : "5 días"}
                      </span>
                    </div>

                    {/* 3 cifras clave arriba */}
                    <div className="mt-5 grid grid-cols-3 gap-2">
                      <div className="rounded-xl border border-white/15 bg-white/[0.08] px-3 py-2 text-center">
                        <p className="text-xl font-black leading-none tabular-nums text-[#c3e72e]">
                          {d.minimoJugadores}
                        </p>
                        <p className="mt-1 text-[10px] font-bold tracking-wider text-white/75 uppercase">
                          Mín. jug.
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/15 bg-white/[0.08] px-3 py-2 text-center">
                        <p className="text-xl font-black leading-none tabular-nums text-white">
                          {d.partidosGarantizados}
                        </p>
                        <p className="mt-1 text-[10px] font-bold tracking-wider text-white/75 uppercase">
                          Garant.
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/15 bg-white/[0.08] px-3 py-2 text-center">
                        <p className="text-xl font-black leading-none tabular-nums text-white">
                          {d.precioJugador}$
                        </p>
                        <p className="mt-1 text-[10px] font-bold tracking-wider text-white/75 uppercase">
                          x jugador
                        </p>
                      </div>
                    </div>
                  </div>

                  <dl className="divide-y divide-slate-100 px-6 py-2 text-sm">
                    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <dt className="text-xs font-black tracking-wider text-[#5b677c] uppercase">Días</dt>
                      <dd className="font-bold text-[#0f2147] sm:text-right">{c.dias}</dd>
                    </div>
                    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <dt className="text-xs font-black tracking-wider text-[#5b677c] uppercase">Horario</dt>
                      <dd className="font-bold text-[#0f2147] sm:text-right">{c.horario}</dd>
                    </div>
                    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <dt className="text-xs font-black tracking-wider text-[#5b677c] uppercase">Plantilla</dt>
                      <dd className="font-bold text-[#0f2147] sm:text-right">
                        Mínimo {enPalabras(d.minimoJugadores)} jugadores
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <dt className="text-xs font-black tracking-wider text-[#5b677c] uppercase">Partidos</dt>
                      <dd className="font-bold text-[#0f2147] sm:text-right">
                        {d.partidosGarantizados} garantizados y {d.partidosFinal} más en final
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <dt className="text-xs font-black tracking-wider text-[#5b677c] uppercase">Inversión</dt>
                      <dd className="font-black text-[#16296e] sm:text-right">
                        {precioPorJugador({ formato: f, precioJugador: d.precioJugador })} · mín. {d.minimoEquipo} $
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>

          {/* Nivel 2: Categorías, Formato de partido y Facturación */}
          <div className="grid gap-6 md:grid-cols-2">
            {/* Categorías */}
            <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-2.5 border-b border-slate-200 bg-[#e9eef7] px-6 py-3.5">
                <span className="h-3.5 w-1 rounded-full bg-[#16296e]" aria-hidden />
                <h3 className="text-sm font-black tracking-wider text-[#16296e] uppercase">
                  Categorías oficiales
                </h3>
              </div>
              <div className="p-6">
                <p className="mb-4 text-sm text-[#5b677c]">
                  Cada empresa inscribe su equipo en la categoría correspondiente.
                </p>
                <ul className="flex flex-wrap gap-2">
                  {categorias.map((c) => (
                    <li
                      key={c.id}
                      className="rounded-xl border border-[#16296e]/15 bg-[#f2f4f9] px-3.5 py-2 text-sm font-black text-[#16296e]"
                    >
                      {c.nombre}
                    </li>
                  ))}
                </ul>
              </div>
            </article>

            {/* Formato + Facturación */}
            <div className="flex flex-col gap-5">
              <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center gap-2.5 border-b border-slate-200 bg-[#e9eef7] px-6 py-3.5">
                  <span className="h-3.5 w-1 rounded-full bg-[#16296e]" aria-hidden />
                  <h3 className="text-sm font-black tracking-wider text-[#16296e] uppercase">
                    Formato de cada partido
                  </h3>
                </div>
                <div className="p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-[#16296e] px-3 py-1.5 text-xs font-black text-white uppercase">
                      Set 1
                    </span>
                    <span className="text-xs font-black text-[#5b677c]">→</span>
                    <span className="rounded-lg bg-[#16296e] px-3 py-1.5 text-xs font-black text-white uppercase">
                      Set 2
                    </span>
                    <span className="text-xs font-black text-[#5b677c]">→</span>
                    <span className="rounded-lg bg-[#c3e72e] px-3 py-1.5 text-xs font-black text-[#0f2147] uppercase">
                      Super tie-break (10 pts)
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-[#3d4c75]">
                    Dos sets y, si hay uno por bando, un super tie-break a diez puntos.
                  </p>
                </div>
              </article>

              <article className="rounded-2xl border border-[#1e45ae]/20 border-l-4 border-l-[#16296e] bg-[#eef3fb] p-5">
                <h3 className="text-xs font-black tracking-[0.16em] text-[#16296e] uppercase">
                  Facturación
                </h3>
                <p className="mt-1.5 text-sm font-semibold text-[#0f2147]">
                  {lineaBCV}.
                </p>
              </article>
            </div>
          </div>

          {/* Nivel 3: Llamado a la acción */}
          {esPagina && (
            <div className="flex flex-col items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#0f2147] via-[#16296e] to-[#1e45ae] px-6 py-7 text-center text-white sm:flex-row sm:px-8 sm:text-left">
              <div>
                <p className="text-[11px] font-black tracking-[0.2em] text-[#c3e72e] uppercase">
                  ¿Listo para competir?
                </p>
                <p className="mt-1 text-xl font-black uppercase">
                  Inscribe a tu empresa en la temporada 2027
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap justify-center gap-3">
                <Link
                  href="/inscripcion"
                  className="inline-flex h-11 items-center rounded-xl bg-[#c3e72e] px-5 text-xs font-black tracking-[0.08em] text-[#0f2147] uppercase transition hover:bg-[#d2f542]"
                >
                  Inscribir equipo
                </Link>
                <Link
                  href="/patrocinio"
                  className="inline-flex h-11 items-center rounded-xl border border-white/35 bg-white/10 px-5 text-xs font-black tracking-[0.08em] text-white uppercase transition hover:bg-white/20"
                >
                  Patrocina
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
