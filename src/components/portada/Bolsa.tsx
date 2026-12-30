import Link from "next/link";

function IconoEquipo() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="9" cy="8" r="3.2" />
      <circle cx="16.5" cy="9.5" r="2.4" />
      <path d="M3 19.5a6 6 0 0 1 12 0" />
      <path d="M15.2 19.5a4.5 4.5 0 0 1 5.8-4.3" />
    </svg>
  );
}

function IconoJugador() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

function IconoFlecha() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/** Refuerzos en el inicio: fondo marino y dos cápsulas simétricas centradas. */
export function FranjaBolsa() {
  return (
    <section
      id="bolsa"
      className="relative isolate overflow-hidden border-y border-white/10 bg-gradient-to-br from-[#071026] via-[#0f2147] to-[#16296e] py-14 text-blanco md:py-[72px]"
    >
      <svg
        aria-hidden
        viewBox="0 0 1440 420"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <polygon points="980,0 1440,0 1440,420 780,420" fill="#1e45ae" fillOpacity="0.22" />
        <line x1="978" y1="0" x2="778" y2="420" stroke="#c3e72e" strokeOpacity="0.2" strokeWidth="1.2" />
      </svg>

      <div className="contenedor">
        <div className="mx-auto grid max-w-4xl items-stretch gap-5 md:grid-cols-2">
          {/* Cápsula 1: equipo buscando refuerzo */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-[36px] border border-white/15 bg-white/[0.07] px-7 py-6 text-center shadow-[0_20px_48px_-22px_rgba(0,0,0,0.55)] backdrop-blur-sm transition hover:border-[#c3e72e]/50 hover:bg-white/[0.1]">
            <div className="flex flex-col items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-full bg-[#c3e72e]/15 text-[#c3e72e] ring-1 ring-[#c3e72e]/35">
                <IconoEquipo />
              </span>
              <h2 className="max-w-[20ch] text-lg leading-snug font-black text-balance uppercase sm:text-xl">
                ¿Eres un equipo buscando un refuerzo?
              </h2>
              <p className="max-w-[32ch] text-xs leading-relaxed text-white/75 sm:text-[13px]">
                Publica tu categoría y recibe jugadores listos para sumarse a tu nómina.
              </p>
            </div>
            <Link
              href="/bolsa?tipo=jugador"
              className="group inline-flex min-h-11 w-full max-w-[220px] items-center justify-center gap-2 rounded-full bg-[#c3e72e] px-6 text-xs font-black tracking-[0.12em] text-[#0f2147] uppercase shadow-[0_12px_28px_-10px_rgba(0,0,0,0.5)] transition hover:bg-[#d2f542] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c3e72e]"
            >
              <span>Soy un equipo</span>
              <IconoFlecha />
            </Link>
          </div>

          {/* Cápsula 2: jugador buscando equipo */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-[36px] border border-white/15 bg-white/[0.07] px-7 py-6 text-center shadow-[0_20px_48px_-22px_rgba(0,0,0,0.55)] backdrop-blur-sm transition hover:border-[#c3e72e]/50 hover:bg-white/[0.1]">
            <div className="flex flex-col items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-full bg-[#c3e72e]/15 text-[#c3e72e] ring-1 ring-[#c3e72e]/35">
                <IconoJugador />
              </span>
              <h2 className="max-w-[22ch] text-lg leading-snug font-black text-balance uppercase sm:text-xl">
                ¿Eres un jugador que quiere reforzar un equipo?
              </h2>
              <p className="max-w-[32ch] text-xs leading-relaxed text-white/75 sm:text-[13px]">
                Registra tu perfil para que los equipos empresariales puedan contactarte.
              </p>
            </div>
            <Link
              href="/bolsa?tipo=equipo"
              className="group inline-flex min-h-11 w-full max-w-[220px] items-center justify-center gap-2 rounded-full bg-[#c3e72e] px-6 text-xs font-black tracking-[0.12em] text-[#0f2147] uppercase shadow-[0_12px_28px_-10px_rgba(0,0,0,0.5)] transition hover:bg-[#d2f542] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c3e72e]"
            >
              <span>Soy jugador</span>
              <IconoFlecha />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
