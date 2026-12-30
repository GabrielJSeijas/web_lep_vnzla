import Link from "next/link";
import type { ReactNode } from "react";
import { Boton } from "../Boton";

const enlace = "font-bold text-[#0f2147] underline decoration-[#0f2147]/60 underline-offset-2 hover:opacity-75";

const PREGUNTAS: [string, ReactNode][] = [
  ["¿Hay que saber jugar?", "La séptima categoría es de iniciación. En la LEP cabemos todos"],
  ["¿Los jugadores tienen que ser empleados?", "Tienen que representar a la empresa, usar su franela y compartir sus valores"],
  [
    "¿Y si no tengo el equipo completo?",
    <>
      <Link href="/bolsa" className={enlace}>Haz clic aquí</Link> y encuentra refuerzos
    </>,
  ],
  [
    "¿Cuánto cuesta participar?",
    <>
      En regiones, <strong>60 $</strong> por jugador,{" "}
      <Link href="/#que-incluye" className={enlace}>todo incluido</Link>, mínimo <strong>240 $</strong> por equipo de{" "}
      <strong>4</strong>. En Caracas, <strong>85 $</strong> por jugador, mínimo <strong>850 $</strong> por equipo de{" "}
      <strong>10</strong>. Se factura a la empresa en bolívares a la tasa del BCV, IVA incluido
    </>,
  ],
  [
    "¿Puedo jugar en varias ciudades?",
    <>
      Sí, puedes inscribir equipos en las <Link href="/#temporada" className={enlace}>paradas</Link> que quieras
    </>,
  ],
];

export function Preguntas() {
  return (
    <section
      id="preguntas"
      className="relative isolate overflow-hidden bg-gradient-to-br from-[#95b50d] via-[#a8cc12] to-[#c3e72e] py-10 text-[#0f2147] md:py-12"
    >
      <svg
        aria-hidden
        viewBox="0 0 1440 480"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <polygon points="940,0 1440,0 1440,480 760,480" fill="#0f2147" fillOpacity="0.07" />
        <line x1="938" y1="0" x2="758" y2="480" stroke="#0f2147" strokeOpacity="0.14" strokeWidth="1.2" />
      </svg>

      <div className="mx-auto max-w-4xl px-6">
        <div className="text-center">
          <p className="text-[11px] font-black tracking-[0.26em] text-[#0f2147]/75 uppercase">
            Resolvemos tus dudas
          </p>
          <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-[#0f2147] uppercase md:text-4xl">
            Preguntas frecuentes
          </h2>
        </div>

        <div className="mt-6 divide-y divide-[#0f2147]/15 border-y border-[#0f2147]/15">
          {PREGUNTAS.map(([pregunta, respuesta]) => (
            <details key={pregunta} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-left [&::-webkit-details-marker]:hidden">
                <span className="text-lg font-extrabold text-[#0f2147] transition group-hover:opacity-75">
                  {pregunta}
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#0f2147]/25 bg-white/50 text-lg font-bold text-[#0f2147] transition group-open:rotate-45 group-open:border-[#0f2147] group-open:bg-[#0f2147] group-open:text-[#c3e72e]">
                  +
                </span>
              </summary>
              <p className="pr-10 pb-5 text-[15px] leading-relaxed text-[#0f2147]/85">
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
      </div>

      <div className="contenedor py-16 text-center">
        <h2 className="font-display text-4xl font-black tracking-tight text-white uppercase md:text-5xl">
          Participa con tu empresa en la LEP
        </h2>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Boton href="/inscripcion">Inscribe a tu equipo</Boton>
        </div>
      </div>
    </section>
  );
}
