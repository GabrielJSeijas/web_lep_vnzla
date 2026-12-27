import Image from "next/image";
import { FOTOS_QUIENES_SOMOS } from "@/data/fotos";

export function QuienesSomos() {
  return (
    <section
      id="quienes-somos"
      className="sobre-claro relative isolate scroll-mt-20 overflow-hidden bg-[#f2f4f9]"
    >
      {/* Fondo editorial sutil (mismo lenguaje de Fórmula LEP) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 opacity-55"
          style={{
            backgroundImage: "radial-gradient(rgba(22,41,110,0.08) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="absolute -top-24 -left-24 size-[380px] rounded-full bg-[#1e45ae]/[0.07] blur-[110px]" />
        <div className="absolute right-0 -bottom-24 size-[380px] rounded-full bg-[#c3e72e]/[0.12] blur-[110px]" />
      </div>

      <div className="contenedor grid items-center gap-12 py-16 lg:grid-cols-[1.08fr_1fr] lg:gap-16 lg:py-[92px]">
        {/* Foto con marco editorial desplazado e insignia FVP */}
        <div className="relative">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-3 -bottom-3 h-full w-full rounded-2xl border-2 border-[#c3e72e]/80 sm:-right-4 sm:-bottom-4"
          />
          <div className={`relative z-10 grid gap-3 ${FOTOS_QUIENES_SOMOS.length > 1 ? "grid-cols-2" : ""}`}>
            {FOTOS_QUIENES_SOMOS.map((foto, i) => (
              <div
                key={foto}
                className={`fondo-foto relative aspect-[4/3] overflow-hidden rounded-2xl shadow-[0_22px_50px_-20px_rgba(15,33,71,0.35)] ${
                  FOTOS_QUIENES_SOMOS.length > 2 && i === 0 ? "col-span-2" : ""
                }`}
              >
                <Image
                  src={foto}
                  alt="Representantes de las empresas en la presentación de la temporada 2027"
                  fill
                  sizes="(min-width: 1024px) 560px, 100vw"
                  className="object-cover"
                  loading="lazy"
                />
              </div>
            ))}
          </div>

          <span className="absolute bottom-4 left-4 z-20 inline-flex items-center gap-2 rounded-lg bg-[#0f2147]/92 px-3 py-1.5 text-[11px] font-black tracking-[0.14em] text-white uppercase shadow-lg backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-[#c3e72e]" aria-hidden />
            Avalada por FVP
          </span>
        </div>

        {/* Bloque editorial */}
        <div>
          <p className="flex items-center gap-3 text-xs font-black tracking-[0.22em] text-[#a8cc12] uppercase">
            <span className="h-[2px] w-7 bg-[#c3e72e]" aria-hidden />
            Quiénes somos
          </p>
          <h2 className="mt-3 text-3xl leading-[1.08] font-black tracking-tight text-[#16296e] uppercase sm:text-4xl lg:text-[42px]">
            La única liga empresarial de pádel de Venezuela
          </h2>
          <p className="mt-5 max-w-[56ch] text-base leading-relaxed text-[#3d4c75] sm:text-[17px]">
            Tu empresa inscribe un equipo, juega con su camisa y conoce a las
            empresas con las que quiere hacer negocios.
          </p>

          {/* Frase protagonista directa sobre el fondo (sin caja) */}
          <blockquote className="mt-6 border-l-[3px] border-l-[#c3e72e] pl-4 text-lg font-black leading-snug text-[#16296e] sm:text-xl">
            El pádel es la excusa; el networking es el objetivo.
          </blockquote>

          <div className="mt-7">
            <a
              href="#como-funciona"
              className="inline-flex items-center gap-2 border-b-2 border-[#c3e72e] pb-1 text-sm font-black tracking-[0.06em] text-[#16296e] uppercase transition hover:text-[#1e45ae]"
            >
              Cómo funciona
              <span aria-hidden>→</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
