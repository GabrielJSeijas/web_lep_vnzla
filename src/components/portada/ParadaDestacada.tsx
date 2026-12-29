import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";
import { Boton } from "@/components/Boton";
import { etiquetaParada, rangoFechas } from "@/lib/formato";
import { obtenerParadasDestacadas } from "@/server/adapters/publico/parada-destacada";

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

type Parada = Awaited<ReturnType<typeof obtenerParadasDestacadas>>[number];

/** Tarjeta de una parada: sede junto al logo, fecha abajo y los dos caminos (inscribir o patrocinar). */
function Tarjeta({ p, compacta }: { p: Parada; compacta: boolean }) {
  const esCaracas = p.estado.slug === "caracas";
  const titulo = esCaracas ? etiquetaParada(p) : `LEP ${p.estado.nombre}`;
  const etiqueta = p.situacion === "EN_JUEGO" ? "En juego" : "Próxima parada";
  return (
    <div
      className={`w-full max-w-[360px] rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco text-marino shadow-[0_18px_48px_rgb(0_0_0/0.3)] lg:justify-self-end ${
        compacta ? "p-4 sm:p-5" : "p-5 sm:p-6"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold tracking-[4px] text-[#3d4c75] uppercase">{etiqueta}</p>
          <p className="mt-1.5 text-sm text-texto">
            {p.sede ? `Sede ${p.sede.nombre}, ${p.ciudad}` : "Sede por confirmar"}
          </p>
        </div>
        {p.sede && <LogoSede slug={p.sede.slug} nombre={p.sede.nombre} />}
      </div>
      <h2 className={`mt-2 leading-none font-black ${compacta ? "text-2xl sm:text-[30px]" : "text-3xl sm:text-[34px]"}`}>{titulo}</h2>
      <p className="mt-2 text-[15px] font-semibold">{rangoFechas(p.fechaInicio, p.fechaFin)}</p>
      {esCaracas && <p className="mt-0.5 text-sm text-texto">Solo los sábados</p>}
      <div className={`flex flex-col gap-3 ${compacta ? "mt-4" : "mt-5"}`}>
        <Boton href={`/inscripcion?estado=${p.estado.slug}`} variante="marino" className="min-h-11! w-full text-[13px]!">Inscribe a tu equipo</Boton>
        <Boton href="/patrocinio" variante="contorno" className="min-h-11! w-full text-[13px]!">Patrocina</Boton>
      </div>
    </div>
  );
}

/** Home: hasta dos paradas a la vez (T3: «Próxima parada» en inscripciones, «En juego» si ya empezó). */
export async function ParadaDestacada() {
  const paradas = await obtenerParadasDestacadas();
  if (paradas.length === 0) {
    return (
      <div className="rounded-3xl bg-blanco/10 p-8 ring-1 ring-blanco/25 backdrop-blur-sm">
        <p className="t-antetitulo text-lima">Temporada 2027</p>
        <p className="mt-4 text-2xl leading-tight font-extrabold">Pronto anunciamos la próxima parada</p>
        <Boton href="/patrocinio" variante="secundario" className="mt-8 w-full">Patrocina</Boton>
      </div>
    );
  }
  return (
    <div className="flex w-full flex-col gap-4 lg:items-end">
      {paradas.map((p) => (
        <Tarjeta key={p.id} p={p} compacta={paradas.length > 1} />
      ))}
    </div>
  );
}
