import Link from "next/link";

function IconoTabla() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-[#c3e72e]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 10h18M9 10v10" />
    </svg>
  );
}

function IconoCalendario() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-[#c3e72e]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

function IconoCancha() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-[#c3e72e]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M12 5v14M3 12h18" />
    </svg>
  );
}

function IconoMarcador() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-[#c3e72e]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
    </svg>
  );
}

function IconoAcceso() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

function IconoFlecha() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

const ACCESOS = [
  { label: "Tabla", Icono: IconoTabla },
  { label: "Calendario", Icono: IconoCalendario },
  { label: "Canchas", Icono: IconoCancha },
  { label: "Marcadores", Icono: IconoMarcador },
] as const;

function FondoGeometria() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1440 260"
      className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
    >
      <polygon points="1040,0 1440,0 1440,260 880,260" fill="#1e45ae" fillOpacity="0.22" />
      <line x1="1038" y1="0" x2="878" y2="260" stroke="#c3e72e" strokeOpacity="0.22" strokeWidth="1.2" />
      <rect x="1150" y="28" width="210" height="204" rx="8" stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1.2" />
      <line x1="1255" y1="28" x2="1255" y2="232" stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1.2" />
      <line x1="1150" y1="130" x2="1360" y2="130" stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1.2" />
    </svg>
  );
}

function BotonAcceso({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/equipo/login"
      className={`group inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-[#c3e72e] px-7 text-xs font-black tracking-[0.12em] whitespace-nowrap text-[#0f2147] uppercase shadow-[0_12px_30px_-10px_rgba(0,0,0,0.5)] transition hover:bg-[#d2f542] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c3e72e] ${className}`}
    >
      <IconoAcceso />
      <span>Acceso para equipos</span>
      <IconoFlecha />
    </Link>
  );
}

/** Llamado a iniciar sesión como equipo (franja de portada o tarjeta embebida). */
export function AccesoEquipos({ banda = false }: { banda?: boolean }) {
  if (!banda) {
    return (
      <div className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-[#091530] via-[#0f2147] to-[#16296e] p-7 text-blanco shadow-[0_18px_48px_-18px_rgba(9,21,48,0.45)] sm:p-9">
        <FondoGeometria />
        <div className="flex flex-col items-center text-center">
          <h2 className="text-2xl leading-tight font-black tracking-tight text-balance sm:text-[28px]">
            ¿Juegas con un equipo inscrito?
          </h2>
          <p className="mt-2.5 max-w-[54ch] text-sm leading-relaxed text-white/80 sm:text-[15px]">
            Entra con la clave de tu equipo y revisa tabla, calendario, canchas y marcadores.
          </p>
          <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-bold tracking-[0.06em] text-white/90 uppercase">
            {ACCESOS.map(({ label, Icono }) => (
              <li key={label} className="inline-flex items-center gap-1.5">
                <Icono />
                <span>{label}</span>
              </li>
            ))}
          </ul>
          <BotonAcceso className="mt-6" />
          <p className="mt-3 text-xs text-white/60">Solo para equipos con acceso activo</p>
        </div>
      </div>
    );
  }

  return (
    <section
      id="acceso-equipos"
      className="relative isolate overflow-hidden border-y border-white/10 bg-gradient-to-r from-[#091530] via-[#0f2147] to-[#16296e] text-blanco"
    >
      <FondoGeometria />
      <div className="contenedor grid items-center gap-8 py-12 md:py-14 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-12">
        <div className="text-center lg:text-left">
          <h2 className="text-2xl leading-[1.1] font-black tracking-tight text-balance sm:text-3xl lg:text-[34px]">
            ¿Juegas con un equipo inscrito?
          </h2>
          <p className="mx-auto mt-3 max-w-[54ch] text-sm leading-relaxed text-white/80 sm:text-base lg:mx-0">
            Entra con las credenciales de tu equipo y consulta en un solo lugar tu tabla, calendario, canchas y marcadores.
          </p>
          <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs font-bold tracking-[0.08em] text-white/90 uppercase lg:justify-start">
            {ACCESOS.map(({ label, Icono }) => (
              <li key={label} className="inline-flex items-center gap-2">
                <Icono />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col items-center gap-2.5 lg:items-end">
          <BotonAcceso className="w-full max-w-[290px] lg:w-auto" />
          <p className="text-xs text-white/65">Solo para equipos con acceso activo</p>
        </div>
      </div>
    </section>
  );
}
