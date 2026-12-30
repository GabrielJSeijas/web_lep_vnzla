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
  logoUrl,
  tam = "md",
}: {
  slug: string;
  nombre: string;
  logoUrl?: string | null;
  tam?: "sm" | "md" | "lg";
}) {
  const rutaLocal = `/logos/sedes/${slug}.png`;
  const hayLocal = !logoUrl && existsSync(join(process.cwd(), "public", rutaLocal));
  const srcFinal = logoUrl ?? (hayLocal ? rutaLocal : null);
  const iniciales = nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const px = tam === "lg" ? 64 : tam === "md" ? 56 : 44;
  const claseCaja = tam === "lg" ? "size-16" : tam === "md" ? "size-14" : "size-11";
  const claseTexto = tam === "lg" ? "text-base" : tam === "md" ? "text-sm" : "text-xs";
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full border border-marino/15 bg-blanco ${claseCaja}`}
    >
      {srcFinal ? (
        logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={srcFinal} alt={nombre} className="size-full object-contain p-1" />
        ) : (
          <Image src={srcFinal} alt={nombre} width={px} height={px} className="size-full object-contain p-1" />
        )
      ) : (
        <span aria-hidden className={`${claseTexto} font-black text-marino/60`}>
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
        compacta ? "p-4" : "max-w-[360px] p-5 sm:p-6"
      }`}
    >
      <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold tracking-[0.22em] text-[#3d4c75] uppercase">
        <span aria-hidden className="inline-block size-2 rounded-full bg-lima ring-2 ring-marino/20" />
        En juego
      </p>

      <div className="my-3 flex flex-col items-center gap-2">
        {p.sede ? (
          <LogoSede slug={p.sede.slug} nombre={p.sede.nombre} logoUrl={p.sede.logoUrl} tam="lg" />
        ) : (
          <span
            aria-hidden
            className="grid size-16 shrink-0 place-items-center rounded-full border border-dashed border-marino/25 bg-marino/[0.02]"
          />
        )}
        <p className={`leading-snug text-texto ${compacta ? "max-w-[190px] text-xs" : "text-sm"}`}>
          {p.sede ? `Sede ${p.sede.nombre}, ${p.ciudad}` : "Sede por confirmar"}
        </p>
        <h2 className={`leading-tight font-black ${compacta ? "text-[21px]" : "text-3xl sm:text-[34px]"}`}>
          {titulo}
        </h2>
        <p className={`font-semibold text-marino/90 ${compacta ? "text-[13px]" : "text-[15px]"}`}>
          {rangoFechas(p.fechaInicio, p.fechaFin)}
        </p>
        {esCaracas && <p className={compacta ? "text-xs text-texto" : "text-sm text-texto"}>Solo los sábados</p>}
      </div>

      <Boton
        href="/equipo/login"
        variante="marino"
        className={compacta ? "min-h-10! w-full px-3! text-[12px]!" : "min-h-11! w-full text-[13px]!"}
      >
        Iniciar sesión
      </Boton>
    </div>
  );
}

/**
 * Tarjeta `INSCRIPCIONES_ABIERTAS` / `INSCRIPCIONES_CERRADAS`: cuando hay una sola
 * conserva exactamente el tamaño original; cuando van dos se compacta para caber lado a lado.
 * Si está cerrada, solo cambia el rótulo y bloquea el botón de inscripción.
 */
function TarjetaInscripciones({ p, compacta }: { p: ParadaHero; compacta: boolean }) {
  const esCaracas = p.estado.slug === "caracas";
  const titulo = esCaracas ? etiquetaParada(p) : `LEP ${p.estado.nombre}`;
  const cerradas = p.situacion === "INSCRIPCIONES_CERRADAS";

  return (
    <div
      className={`flex h-full w-full flex-col justify-between rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco text-marino shadow-[0_18px_48px_rgb(0_0_0/0.3)] ${
        compacta ? "p-4 sm:p-[18px]" : "max-w-[360px] p-5 sm:p-6"
      }`}
    >
      <div>
        <p
          className={
            compacta
              ? "text-[10px] font-extrabold tracking-[0.2em] whitespace-nowrap text-[#3d4c75] uppercase"
              : "text-[11px] font-bold tracking-[4px] whitespace-nowrap text-[#3d4c75] uppercase"
          }
        >
          {cerradas ? "Inscripciones cerradas" : "Inscripciones abiertas"}
        </p>
        <div className={`mt-1.5 flex items-center justify-between gap-2.5 ${compacta ? "min-h-11" : "min-h-14"}`}>
          <p className={`min-w-0 leading-snug text-texto ${compacta ? "text-xs sm:text-[13px]" : "text-sm"}`}>
            {p.sede ? `Sede ${p.sede.nombre}, ${p.ciudad}` : "Sede por confirmar"}
          </p>
          {p.sede ? (
            <LogoSede slug={p.sede.slug} nombre={p.sede.nombre} logoUrl={p.sede.logoUrl} tam={compacta ? "sm" : "md"} />
          ) : (
            <span
              aria-hidden
              className={`shrink-0 rounded-full border border-dashed border-marino/25 bg-marino/[0.02] ${
                compacta ? "size-11" : "size-14"
              }`}
            />
          )}
        </div>

        <h2
          className={`mt-2 leading-tight font-black ${
            compacta ? "mt-2.5 text-[22px]" : "leading-none text-3xl sm:text-[34px]"
          }`}
        >
          {titulo}
        </h2>
        <p className={`mt-2 font-semibold ${compacta ? "mt-1.5 text-[13px]" : "text-[15px]"}`}>
          {rangoFechas(p.fechaInicio, p.fechaFin)}
        </p>
        {esCaracas && <p className={compacta ? "mt-0.5 text-xs text-texto" : "mt-0.5 text-sm text-texto"}>Solo los sábados</p>}
      </div>

      <div className={`flex flex-col ${compacta ? "mt-4 gap-2" : "mt-5 gap-3"}`}>
        {cerradas ? (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className={`t-boton inline-flex w-full cursor-not-allowed items-center justify-center rounded-full border border-marino/15 bg-gris text-marino/45 ${
              compacta ? "min-h-10 px-3 text-[12px]" : "min-h-11 px-5 text-[13px]"
            }`}
          >
            Inscribe a tu equipo
          </button>
        ) : (
          <Boton
            href={`/inscripcion?estado=${p.estado.slug}`}
            variante="marino"
            className={compacta ? "min-h-10! w-full px-3! text-[12px]!" : "min-h-11! w-full text-[13px]!"}
          >
            Inscribe a tu equipo
          </Boton>
        )}
        <Boton
          href="/patrocinio"
          variante="contorno"
          className={compacta ? "min-h-10! w-full px-3! text-[12px]!" : "min-h-11! w-full text-[13px]!"}
        >
          Patrocina
        </Boton>
      </div>
    </div>
  );
}

/** Home: hasta dos paradas lado a lado (EN_JUEGO más angosta a la izquierda, inscripciones a la derecha). */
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
