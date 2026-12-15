import { Suspense } from "react";
import { CIUDADES } from "@/data/ciudades";
import { FOTOS } from "@/data/fotos";
import { TITULAR_PORTADA } from "@/lib/constantes";
import { rangoCorto, rangoFechas } from "@/lib/formato";
import { getEstadosConEdiciones } from "@/server/queries/ediciones";
import { Boton } from "@/components/Boton";
import { FotoFondo } from "@/components/FotoFondo";
import { MapaVenezuela, type PuntoMapa } from "@/components/portada/MapaVenezuela";

async function Mapa() {
  const estados = await getEstadosConEdiciones();
  const puntos: PuntoMapa[] = estados.flatMap((e) => {
    const ciudad = CIUDADES[e.slug];
    const [primera] = e.ediciones;
    if (!ciudad || !primera) return [];
    return {
      slug: e.slug,
      estado: e.nombre,
      ciudad: primera.ciudad,
      ...ciudad,
      resumen:
        e.ediciones.length > 1
          ? `${e.ediciones.length} ediciones`
          : rangoCorto(primera.fechaInicio, primera.fechaFin),
      detalle: e.ediciones.map((ed) => rangoFechas(ed.fechaInicio, ed.fechaFin)),
      destacado: e.ediciones.length > 1,
    };
  });
  return <MapaVenezuela puntos={puntos} />;
}

export function Heroe() {
  return (
    <section id="temporada" className="relative isolate flex min-h-[calc(100svh-74px)] flex-col text-blanco">
      <FotoFondo src={FOTOS.heroe} preload />
      <div className="contenedor grid flex-1 content-center items-center gap-14 pt-16 pb-10 lg:grid-cols-[minmax(0,1fr)_534px] lg:gap-8">
        <div>
          <p className="t-antetitulo text-lima">Temporada 2027</p>
          <h1 className="t-titular mt-5 max-w-[590px]">{TITULAR_PORTADA}</h1>
          <p className="t-texto mt-7 max-w-[480px] text-blanco/85 md:text-lg">
            Siete ciudades, ocho torneos y un intercambio internacional. Elige dónde
            juega tu empresa.
          </p>
          <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row">
            <Boton href="/inscripcion">Inscribe a tu equipo</Boton>
            <Boton href="/patrocinio" variante="secundario">Quiero patrocinar</Boton>
          </div>
        </div>

        <div className="rounded-2xl bg-pie/55 px-3 pt-6 pb-4 sm:px-6 lg:min-h-[455px]">
          <h2 className="text-center text-xs font-bold tracking-[5px] text-lima uppercase">Elige tu estado</h2>
          <Suspense fallback={<div className="aspect-[6/5]" />}>
            <Mapa />
          </Suspense>
        </div>
      </div>

      <a href="#intercambio" className="mx-auto mb-5 flex flex-col items-center gap-1 text-sm font-semibold text-blanco/85">
        La temporada 2027
        <svg viewBox="0 0 24 24" className="size-5 motion-safe:animate-bounce" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </a>
    </section>
  );
}
