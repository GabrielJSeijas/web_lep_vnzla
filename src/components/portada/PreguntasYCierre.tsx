import { FOTOS } from "@/data/fotos";
import { Boton } from "../Boton";
import { FotoFondo } from "../FotoFondo";

const PREGUNTAS = [
  ["¿Hay que saber jugar?", "No. La séptima categoría es de iniciación y el Lepworking no se juega en la cancha."],
  ["¿Los jugadores tienen que ser empleados?", "No. Tienen que representar a la empresa y usar su camisa."],
  ["¿Y si no tengo el equipo completo?", "Te inscribes igual y te ayudamos a completarlo."],
  ["¿Cuánto cuesta?", "Depende del formato. En Regiones, 60 $ por jugador, todo incluido, y mínimo 240 $ por equipo de cuatro. En Caracas, 85 $ + IVA por jugador y mínimo 850 $ por equipo de diez. Se factura a la empresa en bolívares a la tasa del BCV."],
  ["¿Puedo jugar en varias ciudades?", "Sí. Puedes inscribir equipos en las paradas que quieras."],
];

export function Preguntas() {
  return (
    <section
      id="preguntas"
      className="relative isolate overflow-hidden bg-white py-10 md:py-12"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div
          className="absolute inset-0 opacity-[0.45]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #e2e8f0 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <span
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-[280px] leading-none font-black tracking-[-0.06em] text-transparent select-none md:text-[460px] lg:text-[560px]"
          style={{ WebkitTextStroke: "2px rgba(15, 33, 71, 0.055)" }}
        >
          LEP
        </span>
      </div>

      <div className="mx-auto max-w-4xl px-6">
        <div className="text-center">
          <p className="text-[11px] font-black tracking-[0.26em] text-[#6d8700] uppercase">
            Resolvemos tus dudas
          </p>
          <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-[#0f2147] uppercase md:text-4xl">
            Preguntas frecuentes
          </h2>
        </div>

        <div className="mt-6 divide-y divide-[#0f2147]/10 border-y border-[#0f2147]/10">
          {PREGUNTAS.map(([pregunta, respuesta]) => (
            <details key={pregunta} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-left [&::-webkit-details-marker]:hidden">
                <span className="text-lg font-extrabold text-[#0f2147] transition group-hover:text-[#1e45ae]">
                  {pregunta}
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#0f2147]/20 text-lg font-bold text-[#0f2147] transition group-open:rotate-45 group-open:border-[#c3e72e] group-open:bg-[#c3e72e]">
                  +
                </span>
              </summary>
              <p className="pr-10 pb-5 text-[15px] leading-relaxed text-slate-600">
                {respuesta}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Cierre() {
  return (
    <section
      id="cierre"
      className="relative isolate flex min-h-[340px] items-center overflow-hidden bg-gradient-to-br from-[#0a1736] via-[#12265c] to-[#1a3b96] text-white"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <div
          className="absolute inset-y-0 -right-24 w-[45%] bg-white/[0.03]"
          style={{ transform: "skewX(-18deg)" }}
        />
        <span
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-[220px] leading-none font-black tracking-[-0.06em] text-transparent select-none md:text-[320px]"
          style={{ WebkitTextStroke: "2px rgba(195, 231, 46, 0.08)" }}
        >
          2027
        </span>
      </div>

      <div className="contenedor py-16 text-center">
        <p className="text-[11px] font-black tracking-[0.28em] text-[#c3e72e] uppercase">
          La temporada arranca en febrero
        </p>
        <h2 className="mt-3 font-display text-4xl font-black tracking-tight text-white uppercase md:text-5xl">
          ¿Tu empresa va a estar?
        </h2>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Boton href="/inscripcion">Inscribe a tu equipo</Boton>
        </div>
      </div>
    </section>
  );
}
