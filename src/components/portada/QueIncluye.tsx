import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";

const SERVICIOS = [
  "Sede",
  "Canchas",
  "Programación",
  "Pelotas",
  "Mesa técnica",
  "Árbitro",
  "Resultados",
  "Medallas y premios",
] as const;

const LOGO_AGUAFIEL = "/logos/aguafiel.png";
const hayLogoAguafiel = () => existsSync(join(process.cwd(), "public", LOGO_AGUAFIEL));

function IconoServicio({ nombre }: { nombre: (typeof SERVICIOS)[number] }) {
  const base = "size-5 text-[#c3e72e]";
  switch (nombre) {
    case "Sede":
      return (
        <svg viewBox="0 0 24 24" className={base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
      );
    case "Canchas":
      return (
        <svg viewBox="0 0 24 24" className={base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="7" y1="5" x2="7" y2="19" />
          <line x1="17" y1="5" x2="17" y2="19" />
        </svg>
      );
    case "Programación":
      return (
        <svg viewBox="0 0 24 24" className={base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      );
    case "Pelotas":
      return (
        <svg viewBox="0 0 24 24" className={base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M5.5 7.5a7 7 0 0 1 0 9" />
          <path d="M18.5 7.5a7 7 0 0 0 0 9" />
        </svg>
      );
    case "Mesa técnica":
      return (
        <svg viewBox="0 0 24 24" className={base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <line x1="8" y1="9" x2="16" y2="9" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="12" y2="17" />
        </svg>
      );
    case "Árbitro":
      return (
        <svg viewBox="0 0 24 24" className={base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7l-8-4Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "Resultados":
      return (
        <svg viewBox="0 0 24 24" className={base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 19h16" />
          <rect x="6" y="11" width="3" height="8" rx="0.5" />
          <rect x="10.5" y="7" width="3" height="12" rx="0.5" />
          <rect x="15" y="4" width="3" height="15" rx="0.5" />
        </svg>
      );
    case "Medallas y premios":
      return (
        <svg viewBox="0 0 24 24" className={base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M8 21h8" />
          <path d="M12 17v4" />
          <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
          <path d="M7 6H4v2a3 3 0 0 0 3 3" />
          <path d="M17 6h3v2a3 3 0 0 1-3 3" />
        </svg>
      );
  }
}

export function QueIncluye() {
  const logo = hayLogoAguafiel();
  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#071026] via-[#132668] to-[#1a3e9e] py-16 text-white md:py-[84px]">
      <svg aria-hidden viewBox="0 0 1440 580" className="pointer-events-none absolute inset-0 -z-10 h-full w-full" preserveAspectRatio="xMidYMid slice" fill="none">
        <polygon points="940,0 1440,0 1440,580 740,580" fill="#091530" fillOpacity="0.48" />
        <line x1="940" y1="0" x2="740" y2="580" stroke="#ffffff" strokeOpacity="0.1" strokeWidth="1.2" />
        <defs>
          <pattern id="puntosIncluye" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.1" fill="#ffffff" fillOpacity="0.11" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="320" height="420" fill="url(#puntosIncluye)" />
      </svg>

      <div className="contenedor">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-black tracking-[0.22em] text-[#c3e72e] uppercase">
            Todo cubierto
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-white uppercase sm:text-4xl">
            La liga se encarga de todo
          </h2>
          <p className="mt-3 text-sm text-white/75 sm:text-base">
            Tu empresa solo arma el equipo y llega a jugar.
          </p>
        </div>

        {/* Grid simétrico 2x4 (sin filas deformadas) */}
        <ul className="mt-11 grid grid-cols-2 gap-3.5 md:grid-cols-4 md:gap-4">
          {SERVICIOS.map((nombre) => (
            <li
              key={nombre}
              className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-6 text-center backdrop-blur-sm transition hover:border-[#c3e72e]/45 hover:bg-white/[0.1]"
            >
              <span className="grid size-11 place-items-center rounded-xl bg-white/10">
                <IconoServicio nombre={nombre} />
              </span>
              <span className="text-sm font-black tracking-wide text-white">
                {nombre}
              </span>
            </li>
          ))}
        </ul>

        {/* Destacado horizontal de Hidratación oficial */}
        <div className="mt-5 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#c3e72e]/35 bg-white/[0.08] px-6 py-5 backdrop-blur-sm sm:flex-row sm:px-8">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <span className="hidden h-8 w-[3px] rounded-full bg-[#c3e72e] sm:block" aria-hidden />
            <div>
              <p className="text-[11px] font-black tracking-[0.2em] text-[#c3e72e] uppercase">
                Hidratación · Patrocinante oficial
              </p>
              <p className="mt-0.5 text-base font-black text-white">
                Hidratación en cancha garantizada durante toda la parada
              </p>
            </div>
          </div>

          <div className="shrink-0 rounded-xl bg-white px-5 py-2.5 shadow-md">
            {logo ? (
              <Image
                src={LOGO_AGUAFIEL}
                alt="Aguafiel"
                width={154}
                height={80}
                className="h-11 w-auto object-contain"
              />
            ) : (
              <span className="text-sm font-black text-[#16296e]">Aguafiel</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
