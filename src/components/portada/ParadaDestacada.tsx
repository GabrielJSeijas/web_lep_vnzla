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
    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border border-marino/15 bg-blanco sm:size-12">
      {hay ? (
        <Image src={ruta} alt={nombre} width={48} height={48} className="size-full object-contain p-1" />
      ) : (
        <span aria-hidden className="text-xs font-black text-marino/60">{iniciales}</span>
      )}
    </span>
  );
}

export type ParadaHero = Awaited<ReturnType<typeof obtenerParadasDestacadas>>[number];

/**
 * Tarjeta de una parada activa:
 * - `EN_JUEGO`: informativa con badge «En juego» y único botón «Iniciar sesión».
 * - `INSCRIPCIONES_ABIERTAS`: «Recibiendo inscripciones» con «Inscribe a tu equipo» y «Patrocina».
 */
function Tarjeta({ p, compacta }: { p: ParadaHero; compacta: boolean }) {
  const esCaracas = p.estado.slug === "caracas";
  const enJuego = p.situacion === "EN_JUEGO";
  const titulo = esCaracas ? etiquetaParada(p) : `LEP ${p.estado.nombre}`;
  const etiqueta = enJuego ? "En juego" : "Recibiendo inscripciones";

  return (
    <div
      className={`flex h-full w-full flex-col justify-between rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco text-marino shadow-[0_18px_48px_rgb(0_0_0/0.3)] ${
        compacta ? "p-4 sm:p-5" : "max-w-[360px] p-5 sm:p-6"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold tracking-[0.22em] text-[#3d4c75] uppercase">
              {enJuego && (
                <span aria-hidden className="inline-block size-2 rounded-full bg-lima ring-2 ring-marino/20" />
              )}
              {etiqueta}
            </p>
            <p className="mt-1.5 text-xs leading-snug text-texto sm:text-sm">
              {p.sede ? `Sede ${p.sede.nombre}, ${p.ciudad}` : "Sede por confirmar"}
            </p>
          </div>
          {p.sede && <LogoSede slug={p.sede.slug} nombre={p.sede.nombre} />}
        </div>

        <h2
          className={`mt-2.5 leading-tight font-black ${
            compacta ? "text-xl sm:text-[24px]" : "text-3xl sm:text-[32px]"
          }`}
        >
          {titulo}
        </h2>
        <p className={`mt-1.5 font-semibold ${compacta ? "text-sm" : "text-[15px]"}`}>
          {rangoFechas(p.fechaInicio, p.fechaFin)}
        </p>
        {esCaracas && <p className="mt-0.5 text-xs text-texto sm:text-sm">Solo los sábados</p>}
      </div>

      {enJuego ? (
        <div className={compacta ? "mt-4" : "mt-5"}>
          <Boton href="/equipo/login" variante="marino" className="min-h-11! w-full text-[13px]!">
            Iniciar sesión
          </Boton>
        </div>
      ) : (
        <div className={`flex flex-col gap-2.5 ${compacta ? "mt-4" : "mt-5"}`}>
          <Boton href={`/inscripcion?estado=${p.estado.slug}`} variante="marino" className="min-h-11! w-full text-[13px]!">
            Inscribe a tu equipo
          </Boton>
          <Boton href="/patrocinio" variante="contorno" className="min-h-11! w-full text-[13px]!">
            Patrocina
          </Boton>
        </div>
      )}
    </div>
  );
}

/** Home: hasta dos paradas lado a lado (EN_JUEGO izquierda, INSCRIPCIONES_ABIERTAS derecha). */
export async function ParadaDestacada({ paradas }: { paradas?: ParadaHero[] }) {
  const lista = paradas ?? (await obtenerParadasDestacadas());
  if (lista.length === 0) return null;

  if (lista.length === 1) {
    return (
      <div className="flex w-full justify-center lg:justify-end">
        <Tarjeta p={lista[0]!} compacta={false} />
      </div>
    );
  }

  return (
    <div className="grid w-full grid-cols-1 items-stretch gap-4 sm:grid-cols-2">
      {lista.map((p) => (
        <Tarjeta key={p.id} p={p} compacta />
      ))}
    </div>
  );
}
