import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";
import { Boton } from "@/components/Boton";
import { etiquetaParada, rangoFechas } from "@/lib/formato";
import { obtenerParadaDestacada } from "@/server/adapters/publico/parada-destacada";

/**
 * Logo de la sede, por slug. TODO(asset): falta el logo de La Marina Sport Club;
 * copiarlo a public/logos/sedes/la-marina.png (mientras tanto sale un círculo con sus iniciales).
 */
function LogoSede({ slug, nombre }: { slug: string; nombre: string }) {
  const ruta = `/logos/sedes/${slug}.png`;
  const hay = existsSync(join(process.cwd(), "public", ruta));
  const iniciales = nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border border-marino/15 bg-blanco">
      {hay ? (
        <Image src={ruta} alt={nombre} width={56} height={56} className="size-full object-contain p-1" />
      ) : (
        <span aria-hidden className="text-sm font-black text-marino/60">{iniciales}</span>
      )}
    </span>
  );
}

/** Bloque grande «Próxima parada» del home: la parada en curso y los dos caminos (inscribir o patrocinar). */
export async function ParadaDestacada() {
  const p = await obtenerParadaDestacada();
  if (!p) {
    return (
      <div className="rounded-3xl bg-blanco/10 p-8 ring-1 ring-blanco/25 backdrop-blur-sm">
        <p className="t-antetitulo text-lima">Temporada 2027</p>
        <p className="mt-4 text-2xl leading-tight font-extrabold">Pronto anunciamos la próxima parada.</p>
        <Boton href="/patrocinio" variante="secundario" className="mt-8 w-full">Patrocina</Boton>
      </div>
    );
  }
  const abiertas = p.situacion === "INSCRIPCIONES_ABIERTAS";
  const esCaracas = p.estado.slug === "caracas";
  const titulo = esCaracas ? etiquetaParada(p) : `LEP ${p.estado.nombre}`;
  return (
    <div className="w-full max-w-[390px] rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco p-6 text-marino shadow-[0_18px_48px_rgb(0_0_0/0.3)] sm:p-7 lg:justify-self-end">
      <div className="flex items-start justify-between gap-3">
        <p className="pt-1 text-[11px] font-bold tracking-[4px] text-[#3d4c75] uppercase">Próxima parada</p>
        {p.sede && <LogoSede slug={p.sede.slug} nombre={p.sede.nombre} />}
      </div>
      <h2 className="mt-2.5 text-3xl leading-none font-black sm:text-[38px]">{titulo}</h2>
      <p className="mt-3 text-sm font-bold text-[#16296e]">
        {abiertas ? "Arrancaron las inscripciones" : p.situacion === "EN_JUEGO" ? "Se está jugando ahora" : "Pronto abren las inscripciones"}
      </p>
      {p.sede && <p className="mt-3 text-sm text-texto">Sede {p.sede.nombre}, {p.ciudad}</p>}
      <p className="mt-0.5 text-[15px] font-semibold">{rangoFechas(p.fechaInicio, p.fechaFin)}</p>
      {p.formato === "CARACAS" && <p className="mt-0.5 text-sm text-texto">Solo los sábados</p>}
      <div className="mt-5 flex flex-col gap-2.5">
        <Boton href={`/inscripcion?estado=${p.estado.slug}`} variante="marino" className="min-h-11! w-full text-[13px]!">Inscribe a tu equipo</Boton>
        <Boton href="/patrocinio" variante="contorno" className="min-h-11! w-full text-[13px]!">Patrocina</Boton>
      </div>
    </div>
  );
}
