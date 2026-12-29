import { Suspense } from "react";
import { CIUDADES } from "@/data/ciudades";
import { FOTOS } from "@/data/fotos";
import { etiquetaParada, rangoCorto, rangoFechas } from "@/lib/formato";
import { obtenerParadasDestacadas } from "@/server/adapters/publico/parada-destacada";
import { getEstadosConEdiciones } from "@/server/queries/ediciones";
import { FotoFondo } from "@/components/FotoFondo";
import { MapaVenezuela, type PuntoMapa } from "@/components/portada/MapaVenezuela";
import { ParadaDestacada } from "@/components/portada/ParadaDestacada";

async function ContenidoHero() {
  const [estados, destacadas] = await Promise.all([
    getEstadosConEdiciones(),
    obtenerParadasDestacadas(),
  ]);
  const activos = new Set(destacadas.map((d) => d.estado.slug));
  const puntos: PuntoMapa[] = estados.flatMap((e) => {
    const ciudad = CIUDADES[e.slug];
    // La etiqueta muestra la parada que sigue: la primera que no ha terminado.
    const vigente = e.ediciones.find((ed) => ed.situacion !== "FINALIZADA") ?? e.ediciones[0];
    if (!ciudad || !vigente) return [];
    // Caracas tiene dos ediciones: cada una lleva su ciudad con el ordinal y su fecha.
    const lineas =
      e.slug === "caracas" && e.ediciones.length > 1
        ? e.ediciones.map((ed) => ({ ciudad: etiquetaParada(ed), fecha: rangoCorto(ed.fechaInicio, ed.fechaFin) }))
        : [{ ciudad: vigente.ciudad, fecha: rangoCorto(vigente.fechaInicio, vigente.fechaFin) }];
    return {
      slug: e.slug,
      estado: e.nombre,
      ciudad: vigente.ciudad,
      ...ciudad,
      lineas,
      detalle: e.ediciones.map((ed) => rangoFechas(ed.fechaInicio, ed.fechaFin)),
      activo: activos.has(e.slug),
    };
  });

  if (destacadas.length === 0) {
    return (
      <div className="contenedor flex flex-1 flex-col items-center justify-center pt-4 pb-12 text-center">
        <p className="t-antetitulo text-lima">Temporada 2027</p>
        <h1 className="mt-1.5 max-w-[590px] text-[18px] leading-snug font-bold tracking-[4px] uppercase sm:text-[22px] sm:tracking-[5px] lg:text-[24px]">
          Elige dónde juega tu empresa
        </h1>
        <div className="mt-2 w-full max-w-[640px]">
          <MapaVenezuela puntos={puntos} />
        </div>
      </div>
    );
  }

  const dosTarjetas = destacadas.length > 1;
  return (
    <div
      className={`contenedor grid flex-1 items-center gap-6 pt-3 pb-12 lg:gap-8 ${
        dosTarjetas
          ? "lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]"
          : "lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]"
      }`}
    >
      {/* Móvil: primero las tarjetas activas; en escritorio el mapa va a la izquierda. */}
      <div className="order-2 lg:order-1">
        <p className="t-antetitulo text-lima">Temporada 2027</p>
        <h1
          className={`mt-1.5 max-w-[540px] leading-snug font-bold tracking-[4px] uppercase sm:tracking-[5px] ${
            dosTarjetas ? "text-[16px] sm:text-[19px] lg:text-[21px]" : "text-[18px] sm:text-[22px] lg:text-[24px]"
          }`}
        >
          Elige dónde juega tu empresa
        </h1>
        <div className={`w-full ${dosTarjetas ? "max-w-[520px] xl:max-w-[560px]" : "max-w-[620px] xl:max-w-[650px]"}`}>
          <MapaVenezuela puntos={puntos} />
        </div>
      </div>

      <div className="order-1 lg:order-2 lg:flex lg:justify-end">
        <ParadaDestacada paradas={destacadas} />
      </div>
    </div>
  );
}

export function Heroe() {
  return (
    <section id="temporada" className="relative isolate flex min-h-[calc(100svh-86px)] flex-col text-blanco">
      <FotoFondo src={FOTOS.heroe} preload />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-[5] overflow-hidden bg-gradient-to-br from-[#071026] via-[#132668] to-[#1a3e9e]">
        {/* Planos geométricos diagonales de profundidad (sin líneas verdes) */}
        <svg viewBox="0 0 1440 860" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" fill="none">
          <polygon points="820,0 1440,0 1440,860 540,860" fill="#1e45ae" fillOpacity="0.28" />
          <polygon points="1060,0 1440,0 1440,860 790,860" fill="#091530" fillOpacity="0.48" />
          <polygon points="0,620 420,860 0,860" fill="#071026" fillOpacity="0.55" />
          <polygon points="0,0 320,0 0,480" fill="#1e45ae" fillOpacity="0.2" />
          {/* Líneas sutiles blancas de separación */}
          <line x1="818" y1="0" x2="538" y2="860" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.5" />
          <line x1="1060" y1="0" x2="790" y2="860" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.2" />
          <path d="M-20 200 L370 -20" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="1" />
          {/* Malla de puntos sutil en la esquina superior derecha */}
          <defs>
            <pattern id="puntosHero" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.3" fill="#ffffff" fillOpacity="0.14" />
            </pattern>
          </defs>
          <polygon points="980,0 1440,0 1440,520 820,520" fill="url(#puntosHero)" />
        </svg>
        <div className="absolute right-[18%] -bottom-24 h-[340px] w-[520px] -rotate-12 rounded-full bg-[#1e45ae]/30 blur-[110px]" />
      </div>

      <Suspense
        fallback={
          <div className="contenedor flex flex-1 items-center justify-center pt-4 pb-12">
            <div className="aspect-[6/5] w-full max-w-[600px]" />
          </div>
        }
      >
        <ContenidoHero />
      </Suspense>

      <a
        href="#intercambio"
        className="absolute inset-x-0 bottom-2.5 z-10 mx-auto flex w-fit flex-col items-center gap-0.5 text-sm font-semibold text-blanco/85"
      >
        La temporada 2027
        <svg viewBox="0 0 24 24" className="size-5 motion-safe:animate-bounce" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </a>
    </section>
  );
}
