import { marcasPorJerarquia } from "@/server/adapters/publico/marcas";
import { CarruselLogos } from "@/components/CarruselLogos";
import { PATROCINANTES_2026, logosVisibles } from "@/data/patrocinantes";

/**
 * Patrocinantes principales: carrusel que desfila solo, en fichas blancas sobre el azul.
 * Salen del panel; mientras no haya ninguno cargado se muestran los de la temporada 2026.
 */
export async function Patrocinantes() {
  const { principales } = await marcasPorJerarquia();
  const logos = logosVisibles(principales, PATROCINANTES_2026.principales);
  return (
    <section
      id="patrocinantes"
      className="relative isolate overflow-hidden bg-gradient-to-br from-[#0a1736] via-[#12265c] to-[#1a3b96] py-20 text-white md:py-24"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <div
          className="absolute inset-y-0 -left-24 w-[45%] bg-white/[0.03]"
          style={{ transform: "skewX(-18deg)" }}
        />
      </div>

      <div className="contenedor text-center">
        <p className="text-[11px] font-black tracking-[0.26em] text-[#c3e72e] uppercase">
          Respaldan la temporada 2027
        </p>
        <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-white uppercase md:text-4xl">
          Patrocinantes principales
        </h2>
        <div aria-hidden className="mx-auto mt-5 h-[3px] w-14 rounded-full bg-[#c3e72e]" />
      </div>

      <div
        className="relative mt-12 w-full"
        style={{
          maskImage:
            "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
        }}
      >
        <CarruselLogos logos={logos} version="principales" />
      </div>

      <div className="mt-10 flex justify-center">
        <a
          href="/patrocinio"
          className="inline-flex items-center gap-2 rounded-full border border-[#c3e72e]/50 bg-[#c3e72e]/10 px-6 py-2.5 text-xs font-extrabold tracking-[0.14em] text-[#c3e72e] uppercase transition hover:bg-[#c3e72e] hover:text-[#0f2147]"
        >
          Sumar mi marca
          <span aria-hidden>→</span>
        </a>
      </div>
    </section>
  );
}

/** Aliados: mismo estilo que Patrocinantes principales, a menor tamaño y sobre fondo blanco. */
export async function Aliados() {
  const { aliados } = await marcasPorJerarquia();
  const logos = logosVisibles(aliados, PATROCINANTES_2026.aliados);
  return (
    <section
      id="aliados"
      className="relative isolate overflow-hidden bg-white py-14 md:py-16"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #cbd5e1 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div
          className="absolute inset-y-0 -left-20 w-[35%] bg-[#0f2147]/[0.02]"
          style={{ transform: "skewX(-18deg)" }}
        />
      </div>

      <div className="contenedor text-center">
        <h2 className="font-display text-xl font-black tracking-[0.14em] text-[#0f2147] uppercase md:text-2xl">
          Aliados
        </h2>
        <div aria-hidden className="mx-auto mt-3 h-[2px] w-10 rounded-full bg-[#c3e72e]" />
      </div>

      <div
        className="relative mt-8 w-full"
        style={{
          maskImage:
            "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
        }}
      >
        <CarruselLogos logos={logos} version="aliados" />
      </div>
    </section>
  );
}
