import { PREGUNTA_REFUERZOS } from "@/lib/constantes";

export function FranjaBolsa() {
  return (
    <section
      id="bolsa"
      className="relative isolate overflow-hidden bg-gradient-to-br from-[#95b50d] via-[#b4d61d] to-[#c3e72e] py-16 text-[#0f2147] md:py-20"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div
          className="absolute inset-y-0 -right-24 w-[38%] bg-white/[0.14]"
          style={{ transform: "skewX(-18deg)" }}
        />
      </div>

      <div className="contenedor flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
        <div className="max-w-xl">
          <p className="text-[11px] font-black tracking-[0.24em] text-[#0f2147]/70 uppercase">
            Bolsa de refuerzos
          </p>
          <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-[#0f2147] text-balance md:text-4xl">
            {PREGUNTA_REFUERZOS}
          </h2>
          <p className="mt-2 text-[16px] font-medium text-[#0f2147]/80">
            Publícate aquí y te contactan directo.
          </p>
        </div>

        <div className="flex flex-col items-start gap-4 lg:items-center">
          <span
            aria-hidden
            className="font-display text-6xl leading-none font-black tracking-[0.06em] text-transparent select-none md:text-7xl"
            style={{ WebkitTextStroke: "2px rgba(15, 33, 71, 0.25)" }}
          >
            LEP
          </span>
          <div className="flex flex-wrap gap-3">
            <a
              href="/bolsa?tipo=equipo"
              className="inline-flex items-center justify-center rounded-full bg-[#0f2147] px-7 py-3 text-xs font-extrabold tracking-[0.14em] text-white uppercase shadow-md transition hover:bg-[#1e45ae]"
            >
              Soy jugador
            </a>
            <a
              href="/bolsa?tipo=jugador"
              className="inline-flex items-center justify-center rounded-full border-2 border-[#0f2147] bg-transparent px-7 py-3 text-xs font-extrabold tracking-[0.14em] text-[#0f2147] uppercase transition hover:bg-[#0f2147] hover:text-white"
            >
              Soy un equipo
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
