import Image from "next/image";
import Link from "next/link";
import { FOTOS } from "@/data/fotos";

/** Refuerzos en el inicio: fondo marino, dos cápsulas ovaladas con sus botones y la foto ovalada a la derecha. */
export function FranjaBolsa() {
  const imagen = FOTOS.tarjetaInscribe; // TODO(asset): imagen de la LEP definitiva
  return (
    <section
      id="bolsa"
      className="relative isolate overflow-hidden border-y border-white/10 bg-gradient-to-br from-[#071026] via-[#0f2147] to-[#16296e] py-16 text-blanco md:py-20"
    >
      {/* Fondo sutil geométrico acorde al resto de franjas azules */}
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

      <div className="contenedor grid items-stretch gap-5 lg:grid-cols-[1fr_1fr_0.75fr]">
        {/* Cápsula 1: equipo buscando refuerzo */}
        <div className="flex flex-col items-center justify-between gap-6 rounded-[44px] border border-white/15 bg-white/[0.07] px-8 py-9 text-center backdrop-blur-sm transition hover:border-[#c3e72e]/50 hover:bg-white/[0.1]">
          <h2 className="max-w-[18ch] text-xl leading-snug font-black text-balance uppercase sm:text-2xl">
            ¿Eres un equipo buscando un refuerzo?
          </h2>
          <Link
            href="/bolsa?tipo=jugador"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#c3e72e] px-8 text-xs font-black tracking-[0.14em] text-[#0f2147] uppercase shadow-[0_12px_28px_-10px_rgba(0,0,0,0.5)] transition hover:bg-[#d2f542] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c3e72e]"
          >
            Soy un equipo
          </Link>
        </div>

        {/* Cápsula 2: jugador buscando equipo */}
        <div className="flex flex-col items-center justify-between gap-6 rounded-[44px] border border-white/20 bg-[#1e45ae]/65 px-8 py-9 text-center backdrop-blur-sm transition hover:border-white/45 hover:bg-[#1e45ae]/80">
          <h2 className="max-w-[20ch] text-xl leading-snug font-black text-balance uppercase sm:text-2xl">
            ¿Eres un jugador que quiere reforzar un equipo empresarial?
          </h2>
          <Link
            href="/bolsa?tipo=equipo"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-blanco px-8 text-xs font-black tracking-[0.14em] text-[#0f2147] uppercase shadow-[0_12px_28px_-10px_rgba(0,0,0,0.5)] transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Soy jugador
          </Link>
        </div>

        {/* Cápsula 3: imagen ovalada */}
        <div className="relative hidden min-h-56 overflow-hidden rounded-[999px] bg-[#091530] ring-2 ring-[#c3e72e]/35 lg:block">
          {imagen && (
            <Image
              src={imagen}
              alt="Jugadores de la LEP en la cancha"
              fill
              sizes="300px"
              className="object-cover"
              loading="lazy"
            />
          )}
        </div>
      </div>
    </section>
  );
}
