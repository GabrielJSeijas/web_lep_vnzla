import { edicionesPrevias } from "@/server/adapters/publico/ediciones-previas";
import { EdicionesPreviasCarrusel } from "./EdicionesPreviasCarrusel";

/** «Ediciones previas»: separada de «Temporada 2027». Con `estado` muestra solo las de ese estado. */
export async function EdicionesPrevias({ estado }: { estado?: string }) {
  const lista = (await edicionesPrevias()).filter((e) => !estado || e.estadoSlug === estado);
  if (lista.length === 0) return null;
  return (
    <section
      id="ediciones-previas"
      className="relative isolate overflow-hidden bg-gradient-to-br from-[#95b50d] via-[#b4d61d] to-[#c3e72e] py-20 text-[#0f2147] md:py-24"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-y-0 -right-24 w-[42%] bg-white/[0.14]"
          style={{ transform: "skewX(-18deg)" }}
        />
        <div className="absolute -bottom-36 -left-32 h-[380px] w-[380px] rounded-full border-[40px] border-[#0f2147]/[0.06]" />
      </div>

      <div className="contenedor">
        <div className="text-center">
          <p className="text-[11px] font-black tracking-[0.26em] text-[#0f2147]/70 uppercase">
            Archivo oficial
          </p>
          <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-[#0f2147] uppercase md:text-4xl">
            Ediciones previas
          </h2>
          <div aria-hidden className="mx-auto mt-4 h-[3px] w-14 rounded-full bg-[#0f2147]" />
        </div>

        <EdicionesPreviasCarrusel lista={lista} />
      </div>
    </section>
  );
}
