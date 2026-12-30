import Link from "next/link";

const CATEGORIAS_OFICIALES = ["7ma", "6ta", "Suma 11", "Máster 45"] as const;

const COLUMNAS_FORMULA = [
  {
    clave: "INTERIOR",
    titulo: "Regiones",
    borde: "border-[#16296e]",
    dias: "Cinco días, de martes a sábado",
    horario: "A partir de las 5:30 p. m.",
    minimoJugadores: 4,
    partidosGarantizados: 6,
    subnotaPartidos: "más 2 si llegan a la final",
    precioJugador: 60,
    minimoEquipo: 240,
  },
  {
    clave: "CARACAS",
    titulo: "Caracas",
    borde: "border-[#c3e72e]",
    dias: "Siete sábados seguidos",
    horario: "Tres bloques: 10:30 a. m. a 2:00 p. m., 2:00 a 5:30 p. m. y 5:30 a 9:00 p. m.",
    minimoJugadores: 10,
    partidosGarantizados: 18,
    subnotaPartidos: "",
    precioJugador: 85,
    minimoEquipo: 850,
  },
] as const;

export function BasesCompeticion({ titulo = "h2" }: { titulo?: "h1" | "h2" }) {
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
      </div>

      <div className="contenedor-estado">
        <div className="max-w-2xl">
          <p className="text-xs font-black tracking-[0.22em] text-[#6d8700] uppercase">
            Temporada 2027
          </p>
          <Titulo className="mt-2 text-4xl font-black tracking-tight text-[#16296e] uppercase sm:text-6xl">
            Fórmula LEP
          </Titulo>
          <p className="mt-4 text-lg leading-relaxed text-[#3d4c75]">
            Elige el formato de tu ciudad y prepara a tu equipo
          </p>
        </div>

        {/* Dos formatos: Regiones y Caracas, con valores fijos y cifras alineadas verticalmente */}
        <div className="mt-12 grid items-stretch gap-12 lg:grid-cols-2 lg:gap-16">
          {COLUMNAS_FORMULA.map((f) => (
            <div
              key={f.clave}
              className={`flex h-full flex-col border-t-4 pt-7 ${f.borde}`}
            >
              <div className="flex-1 pb-6">
                <h3 className="text-3xl font-black text-[#16296e] uppercase">
                  {f.titulo}
                </h3>
                <p className="mt-2 text-sm font-semibold text-[#3d4c75]">{f.dias}</p>
                <p className="mt-1 max-w-[46ch] text-sm leading-relaxed font-medium text-[#5b677c]">
                  {f.horario}
                </p>
              </div>

              <div className="mt-auto grid grid-cols-3 gap-4 border-y border-[#16296e]/12 py-6">
                <div>
                  <p className="text-4xl font-black leading-none text-[#6d8700] tabular-nums sm:text-5xl">
                    {f.minimoJugadores}
                  </p>
                  <p className="mt-2 text-xs font-bold text-[#5b677c]">jugadores mínimo</p>
                </div>
                <div>
                  <p className="text-4xl font-black leading-none text-[#6d8700] tabular-nums sm:text-5xl">
                    {f.partidosGarantizados}
                  </p>
                  <p className="mt-2 text-xs font-bold text-[#5b677c]">partidos garantizados</p>
                  <p className="mt-1 min-h-[16px] text-[11px] text-[#5b677c]">{f.subnotaPartidos}</p>
                </div>
                <div>
                  <p className="text-4xl font-black leading-none text-[#6d8700] tabular-nums sm:text-5xl">
                    {f.precioJugador}&nbsp;$
                  </p>
                  <p className="mt-2 text-xs font-bold text-[#5b677c]">por jugador</p>
                  <p className="mt-1 min-h-[16px] text-[11px] text-[#5b677c]">
                    mín. {f.minimoEquipo}&nbsp;$ por equipo
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Categorías: una sola vez, en una fila */}
        <div className="mt-12 border-t border-[#16296e]/12 pt-8">
          <p className="text-xs font-black tracking-[0.18em] text-[#16296e] uppercase">
            Categorías oficiales | Masculino
          </p>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CATEGORIAS_OFICIALES.map((c) => (
              <li key={c} className="border-l-[3px] border-l-[#c3e72e] py-1 pl-3.5 text-lg font-black leading-tight tracking-tight text-[#16296e]">
                {c}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-12 flex justify-center">
          <Link
            href="/inscripcion"
            className="inline-flex h-12 items-center justify-center rounded-xl bg-[#0f2147] px-8 text-xs font-black tracking-[0.08em] text-[#c3e72e] uppercase shadow-md transition hover:bg-[#1e45ae] hover:text-white"
          >
            Inscribe a tu equipo →
          </Link>
        </div>
      </div>
    </section>
  );
}
