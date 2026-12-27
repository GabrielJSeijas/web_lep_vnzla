import Image from "next/image";
import { FOTOS_QUIENES_SOMOS } from "@/data/fotos";

export function QuienesSomos() {
  const fotos = FOTOS_QUIENES_SOMOS;
  const ALT = "Representantes de las empresas en la presentación de la temporada 2027";
  return (
    <section
      id="quienes-somos"
      className="relative isolate scroll-mt-0 overflow-hidden bg-gradient-to-br from-[#071026] via-[#132668] to-[#1e45ae] text-white"
    >
      {/* Fondo diagonal azul con marca de agua LEP */}
      <svg
        aria-hidden
        viewBox="0 0 1440 620"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <polygon points="900,0 1440,0 1440,620 720,620" fill="#091530" fillOpacity="0.45" />
        <line x1="900" y1="0" x2="720" y2="620" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.5" />
      </svg>

      <div className="contenedor grid items-center gap-12 py-16 lg:grid-cols-[1.08fr_1fr] lg:gap-16 lg:py-[92px]">
        <div className="relative">
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-3 -left-3 h-full w-full rounded-2xl bg-[#c3e72e]"
          />
          {fotos.length > 1 ? (
            /* Mosaico de fotos de jornada: la primera ocupa dos filas. */
            <div className="relative z-10 grid aspect-[4/3] grid-cols-2 grid-rows-2 gap-2 overflow-hidden rounded-2xl shadow-[0_24px_60px_-18px_rgba(0,0,0,0.55)]">
              {fotos.slice(0, 3).map((f, i) => (
                <div key={f} className={`relative overflow-hidden ${i === 0 ? "row-span-2" : ""}`}>
                  <Image src={f} alt={ALT} fill sizes="(min-width: 1024px) 280px, 50vw" className="object-cover" loading="lazy" />
                </div>
              ))}
            </div>
          ) : (
            <div className="relative z-10 aspect-[4/3] overflow-hidden rounded-2xl shadow-[0_24px_60px_-18px_rgba(0,0,0,0.55)]">
              <Image src={fotos[0]!} alt={ALT} fill sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" loading="lazy" />
            </div>
          )}
        </div>

        <div>
          <p className="text-xs font-black tracking-[0.22em] text-[#c3e72e] uppercase">
            Quiénes somos
          </p>
          <h2 className="mt-3 text-3xl leading-[1.08] font-black tracking-tight text-white uppercase sm:text-4xl lg:text-[42px]">
            La única liga empresarial de pádel de Venezuela
          </h2>
          <p className="mt-5 max-w-[54ch] text-base leading-relaxed font-medium text-white/80">
            Tu empresa inscribe un equipo, juega con su camisa y conoce a las empresas con las que quiere hacer negocios.
          </p>
          <blockquote className="mt-6 border-l-[3px] border-l-[#c3e72e] pl-4 text-lg font-black leading-snug text-[#c3e72e] sm:text-xl">
            El pádel es la excusa; el networking es el objetivo.
          </blockquote>
          <a
            href="#como-funciona"
            className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl bg-[#c3e72e] px-5 text-xs font-black tracking-[0.08em] text-[#0f2147] uppercase transition hover:bg-[#d2f542]"
          >
            Cómo funciona →
          </a>
        </div>
      </div>
    </section>
  );
}
