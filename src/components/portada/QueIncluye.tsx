import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";

const FILA_SUPERIOR = ["Sede", "Canchas", "Programación", "Pelotas"] as const;
const FILA_INFERIOR = ["Mesa técnica", "Árbitros", "Resultados", "Medallas y premios"] as const;

const LOGO_AGUAFIEL = "/logos/aguafiel.png";
const hayLogoAguafiel = () => existsSync(join(process.cwd(), "public", LOGO_AGUAFIEL));

export function QueIncluye() {
  const logo = hayLogoAguafiel();
  return (
    <section id="que-incluye" className="relative isolate overflow-hidden bg-gradient-to-br from-[#95b50d] via-[#a8cc12] to-[#c3e72e] py-16 text-[#0f2147] md:py-[84px]">
      <svg aria-hidden viewBox="0 0 1440 580" className="pointer-events-none absolute inset-0 -z-10 h-full w-full" preserveAspectRatio="xMidYMid slice" fill="none">
        <polygon points="880,0 1440,0 1440,580 700,580" fill="#0f2147" fillOpacity="0.08" />
        <line x1="880" y1="0" x2="700" y2="580" stroke="#0f2147" strokeOpacity="0.14" strokeWidth="1.2" />
        <defs>
          <pattern id="puntosIncluyeLima" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.1" fill="#0f2147" fillOpacity="0.1" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="320" height="580" fill="url(#puntosIncluyeLima)" />
      </svg>

      <div className="contenedor">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-black tracking-[0.22em] text-[#0f2147]/75 uppercase">
            Todo cubierto
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-[#0f2147] uppercase sm:text-4xl">
            La liga se encarga de todo
          </h2>
        </div>

        {/* Fila 1 */}
        <ul className="mt-10 grid grid-cols-2 gap-3.5 md:grid-cols-4">
          {FILA_SUPERIOR.map((nombre) => (
            <li
              key={nombre}
              className="flex min-h-[78px] items-center justify-center rounded-2xl bg-white px-4 py-4 text-center text-sm font-black text-[#0f2147] shadow-[0_8px_24px_-14px_rgba(15,33,71,0.28)]"
            >
              {nombre}
            </li>
          ))}
        </ul>

        {/* Hidratación / Agua Fiel en el medio */}
        <div className="mx-auto my-5 flex w-fit max-w-full flex-wrap items-center justify-center gap-x-6 gap-y-3 rounded-2xl bg-white px-7 py-5 shadow-[0_12px_30px_-16px_rgba(15,33,71,0.3)]">
          <p className="text-base font-black text-[#0f2147]">Hidratación</p>
          <span aria-hidden className="hidden h-12 w-[1.5px] bg-[#0f2147]/15 sm:block" />
          <div className="-mt-1.5 flex flex-col items-center gap-0.5">
            <p className="text-[10.5px] font-bold tracking-[0.16em] text-[#5b677c] uppercase">
              Patrocinante oficial
            </p>
            {logo ? (
              <Image
                src={LOGO_AGUAFIEL}
                alt="Agua Fiel"
                width={154}
                height={80}
                className="h-12 w-auto object-contain"
              />
            ) : (
              <span className="text-sm font-black text-[#16296e]">Agua Fiel</span>
            )}
          </div>
        </div>

        {/* Fila 2 */}
        <ul className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
          {FILA_INFERIOR.map((nombre) => (
            <li
              key={nombre}
              className="flex min-h-[78px] items-center justify-center rounded-2xl bg-white px-4 py-4 text-center text-sm font-black text-[#0f2147] shadow-[0_8px_24px_-14px_rgba(15,33,71,0.28)]"
            >
              {nombre}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
