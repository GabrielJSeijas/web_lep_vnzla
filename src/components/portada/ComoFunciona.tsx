const PASOS = [
  ["Eliges tu ciudad", "Ocho torneos en siete ciudades. Juegas donde te sirva."],
  ["Inscribes tu equipo", "Mínimo cuatro jugadores en Regiones, diez en Caracas. No tienen que ser empleados."],
  ["Juegas tu categoría", "Seis partidos garantizados en Regiones, dieciocho en Caracas."],
  ["Te quedan las relaciones", "Conociste a las empresas con las que querías hablar."],
];

export function ComoFunciona() {
  return (
    <section
      id="como-funciona"
      className="sobre-claro relative isolate overflow-hidden bg-[#f2f4f9] py-20 md:py-[96px]"
    >
      {/* Fondo editorial con detalles geométricos (sin texto) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage: "radial-gradient(rgba(22,41,110,0.09) 1px, transparent 1px)",
            backgroundSize: "26px 26px",
          }}
        />
        <div className="absolute -top-20 -right-24 size-[420px] rounded-full bg-[#1e45ae]/[0.08] blur-[110px]" />
        <div className="absolute -bottom-24 -left-24 size-[420px] rounded-full bg-[#c3e72e]/[0.14] blur-[110px]" />
        <svg
          viewBox="0 0 1440 560"
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <polygon points="0,0 440,0 240,560 0,560" fill="#16296e" fillOpacity="0.035" />
          <polygon points="1080,0 1440,0 1440,560 920,560" fill="#16296e" fillOpacity="0.03" />
          <line x1="440" y1="0" x2="240" y2="560" stroke="#16296e" strokeOpacity="0.08" strokeWidth="1.2" />
          <line x1="1080" y1="0" x2="920" y2="560" stroke="#16296e" strokeOpacity="0.08" strokeWidth="1.2" />
          <path
            d="M-60 440 C 320 340, 680 540, 1080 410 S 1380 280, 1520 330"
            stroke="#a8cc12"
            strokeOpacity="0.22"
            strokeWidth="1.5"
            strokeDasharray="6 8"
          />
          <circle cx="1280" cy="120" r="140" stroke="#16296e" strokeOpacity="0.06" strokeWidth="1.2" />
          <circle cx="1280" cy="120" r="90" stroke="#a8cc12" strokeOpacity="0.14" strokeWidth="1" />
        </svg>
      </div>

      <div className="contenedor">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-black tracking-[0.22em] text-[#a8cc12] uppercase">
            Así se entra
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-[#16296e] uppercase sm:text-4xl">
            Cuatro pasos para estar en cancha
          </h2>
        </div>

        <ol className="relative mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7">
          {/* Línea conectora horizontal (escritorio) */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-12 right-[12%] left-[12%] hidden h-[2px] bg-[#16296e]/25 lg:block"
          />

          {PASOS.map(([titulo, texto], i) => (
            <li
              key={titulo}
              className="relative flex flex-col items-start lg:items-center lg:text-center"
            >
              {/* Cuadrito grande uniforme con número monumental en contorno */}
              <span
                aria-hidden
                className="relative z-10 grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border-t-4 border-t-[#c3e72e] bg-gradient-to-br from-[#0f2147] to-[#16296e] shadow-[0_14px_30px_-14px_rgba(15,33,71,0.5)] ring-4 ring-[#f2f4f9]"
              >
                <span
                  className="select-none text-5xl leading-none font-black text-transparent tabular-nums"
                  style={{ WebkitTextStroke: "2px #c3e72e" }}
                >
                  0{i + 1}
                </span>
              </span>

              <h3 className="mt-6 text-[17px] font-black text-[#16296e]">
                {titulo}
              </h3>
              <p className="mt-2 max-w-[27ch] text-[15px] leading-relaxed text-[#3d4c75]">
                {texto}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
