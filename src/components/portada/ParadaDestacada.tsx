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
function LogoSede({
  slug,
  nombre,
  grande = false,
}: {
  slug: string;
  nombre: string;
  grande?: boolean;
}) {
  const ruta = `/logos/sedes/${slug}.png`;
  const hay = existsSync(join(process.cwd(), "public", ruta));
  const iniciales = nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const px = grande ? 64 : 44;
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full border border-marino/15 bg-blanco ${
        grande ? "size-16" : "size-11"
      }`}
    >
      {hay ? (
        <Image src={ruta} alt={nombre} width={px} height={px} className="size-full object-contain p-1.5" />
      ) : (
        <span aria-hidden className={`${grande ? "text-base" : "text-xs"} font-black text-marino/60`}>
          {iniciales}
        </span>
      )}
    </span>
  );
}

export type ParadaHero = Awaited<ReturnType<typeof obtenerParadasDestacadas>>[number];

/**
 * Tarjeta `EN_JUEGO`: más angosta horizontalmente y con jerarquía vertical centrada
 * (En juego → Logo → Sede → Nombre → Fecha → Iniciar sesión).
 */
function TarjetaEnJuego({ p, compacta }: { p: ParadaHero; compacta: boolean }) {
  const esCaracas = p.estado.slug === "caracas";
  const titulo = esCaracas ? etiquetaParada(p) : `LEP ${p.estado.nombre}`;

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-between rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco text-center text-marino shadow-[0_18px_48px_rgb(0_0_0/0.3)] ${
        compacta ? "p-4" : "max-w-[300px] p-5 sm:p-6"
      }`}
    >
      <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold tracking-[0.22em] text-[#3d4c75] uppercase">
        <span aria-hidden className="inline-block size-2 rounded-full bg-lima ring-2 ring-marino/20" />
        En juego
      </p>

      <div className="my-3 flex flex-col items-center gap-2">
        {p.sede && <LogoSede slug={p.sede.slug} nombre={p.sede.nombre} grande />}
        <p className="max-w-[190px] text-xs leading-snug text-texto">
          {p.sede ? `Sede ${p.sede.nombre}, ${p.ciudad}` : "Sede por confirmar"}
        </p>
        <h2 className={`leading-tight font-black ${compacta ? "text-[21px]" : "text-2xl sm:text-[26px]"}`}>
          {titulo}
        </h2>
        <p className={`font-semibold text-marino/90 ${compacta ? "text-[13px]" : "text-sm"}`}>
          {rangoFechas(p.fechaInicio, p.fechaFin)}
        </p>
        {esCaracas && <p className="text-xs text-texto">Solo los sábados</p>}
      </div>

      <Boton href="/equipo/login" variante="marino" className="min-h-10! w-full px-3! text-[12px]!">
        Iniciar sesión
      </Boton>
    </div>
  );
}

/**
 * Tarjeta `INSCRIPCIONES_ABIERTAS`: conserva sede, logo, nombre, fechas y los dos
 * botones (Inscribe a tu equipo / Patrocina) en formato compacto cuando van dos.
 */
function TarjetaInscripciones({ p, compacta }: { p: ParadaHero; compacta: boolean }) {
  const esCaracas = p.estado.slug === "caracas";
  const titulo = esCaracas ? etiquetaParada(p) : `LEP ${p.estado.nombre}`;

  return (
    <div
      className={`flex h-full w-full flex-col justify-between rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco text-marino shadow-[0_18px_48px_rgb(0_0_0/0.3)] ${
        compacta ? "p-4 sm:p-[18px]" : "max-w-[350px] p-5 sm:p-6"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold tracking-[0.2em] text-[#3d4c75] uppercase">
              Inscripciones abiertas
            </p>
            <p className="mt-1.5 text-xs leading-snug text-texto sm:text-[13px]">
              {p.sede ? `Sede ${p.sede.nombre}, ${p.ciudad}` : "Sede por confirmar"}
            </p>
          </div>
          {p.sede && <LogoSede slug={p.sede.slug} nombre={p.sede.nombre} />}
        </div>

        <h2
          className={`mt-2.5 leading-tight font-black ${
            compacta ? "text-[22px]" : "text-3xl sm:text-[32px]"
          }`}
        >
          {titulo}
        </h2>
        <p className={`mt-1.5 font-semibold ${compacta ? "text-[13px]" : "text-[15px]"}`}>
          {rangoFechas(p.fechaInicio, p.fechaFin)}
        </p>
        {esCaracas && <p className="mt-0.5 text-xs text-texto">Solo los sábados</p>}
      </div>

      <div className={`flex flex-col gap-2 ${compacta ? "mt-4" : "mt-5"}`}>
        <Boton
          href={`/inscripcion?estado=${p.estado.slug}`}
          variante="marino"
          className="min-h-10! w-full px-3! text-[12px]!"
        >
          Inscribe a tu equipo
        </Boton>
        <Boton
          href="/patrocinio"
          variante="contorno"
          className="min-h-10! w-full px-3! text-[12px]!"
        >
          Patrocina
        </Boton>
      </div>
    </div>
  );
}

/** Home: hasta dos paradas lado a lado (EN_JUEGO más angosta a la izquierda, INSCRIPCIONES_ABIERTAS a la derecha). */
export async function ParadaDestacada({ paradas }: { paradas?: ParadaHero[] }) {
  const lista = paradas ?? (await obtenerParadasDestacadas());
  if (lista.length === 0) return null;

  if (lista.length === 1) {
    const unica = lista[0]!;
    return (
      <div className="flex w-full justify-center lg:justify-end">
        {unica.situacion === "EN_JUEGO" ? (
          <TarjetaEnJuego p={unica} compacta={false} />
        ) : (
          <TarjetaInscripciones p={unica} compacta={false} />
        )}
      </div>
    );
  }

  const esParMixto =
    lista[0]!.situacion === "EN_JUEGO" && lista[1]!.situacion !== "EN_JUEGO";

  return (
    <div
      className={`grid w-full grid-cols-1 items-stretch gap-3.5 ${
        esParMixto ? "sm:grid-cols-[228px_274px]" : "sm:grid-cols-[250px_250px]"
      }`}
    >
      {lista.map((p) =>
        p.situacion === "EN_JUEGO" ? (
          <TarjetaEnJuego key={p.id} p={p} compacta />
        ) : (
          <TarjetaInscripciones key={p.id} p={p} compacta />
        ),
      )}
    </div>
  );
}
