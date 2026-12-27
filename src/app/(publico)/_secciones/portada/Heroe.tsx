import { Suspense } from "react";
import { CIUDADES } from "@/data/ciudades";
import { FOTOS } from "@/data/fotos";
import { rangoCorto, rangoFechas } from "@/lib/formato";
import { obtenerParadaDestacada } from "@/server/adapters/publico/parada-destacada";
import { getEstadosConEdiciones } from "@/server/queries/ediciones";
import { FotoFondo } from "@/components/FotoFondo";
import { MapaVenezuela, type PuntoMapa } from "@/components/portada/MapaVenezuela";
import { ParadaDestacada } from "@/components/portada/ParadaDestacada";

async function Mapa() {
  const [estados, destacada] = await Promise.all([getEstadosConEdiciones(), obtenerParadaDestacada()]);
  const puntos: PuntoMapa[] = estados.flatMap((e) => {
    const ciudad = CIUDADES[e.slug];
    // La etiqueta muestra la parada que sigue: la primera que no ha terminado.
    const vigente = e.ediciones.find((ed) => ed.situacion !== "FINALIZADA") ?? e.ediciones[0];
    if (!ciudad || !vigente) return [];
    return {
      slug: e.slug,
      estado: e.nombre,
      ciudad: vigente.ciudad,
      ...ciudad,
      fecha: rangoCorto(vigente.fechaInicio, vigente.fechaFin),
      detalle: e.ediciones.map((ed) => rangoFechas(ed.fechaInicio, ed.fechaFin)),
      activo: destacada?.estado.slug === e.slug,
    };
  });
  return <MapaVenezuela puntos={puntos} />;
}

export function Heroe() {
  return (
    <section id="temporada" className="relative isolate flex min-h-[calc(100svh-76px)] flex-col text-blanco">
      <FotoFondo src={FOTOS.heroe} preload />
      <div className="contenedor grid flex-1 items-center gap-6 pt-3 pb-12 lg:grid-cols-[minmax(0,1.38fr)_minmax(0,0.82fr)] lg:gap-8">
        {/* Móvil: primero la parada y sus botones; en escritorio el mapa va a la izquierda. */}
        <div className="order-2 lg:order-1">
          <p className="t-antetitulo text-lima">Temporada 2027</p>
          {/* Misma fuente que «Temporada 2027», un poco más grande, para que el mapa y la parada entren en la primera pantalla. */}
          <h1 className="mt-1.5 max-w-[590px] text-[18px] leading-snug font-bold tracking-[4px] uppercase sm:text-[22px] sm:tracking-[5px] lg:text-[24px]">
            Elige dónde juega tu empresa
          </h1>
          <div className="w-full max-w-[700px] xl:max-w-[740px]">
            <Suspense fallback={<div className="aspect-[6/5]" />}>
              <Mapa />
            </Suspense>
          </div>
        </div>

        <div className="order-1 lg:order-2 lg:flex lg:justify-end">
          <Suspense fallback={<div className="min-h-[300px] rounded-2xl bg-blanco/10" />}>
            <ParadaDestacada />
          </Suspense>
        </div>
      </div>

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
