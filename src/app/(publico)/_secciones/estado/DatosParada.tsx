import Link from "next/link";
import type { ReactNode } from "react";
import { CIUDADES } from "@/data/ciudades";
import { ESEQUIBO, proyectar, VENEZUELA, VENEZUELA_UNIDA } from "@/data/mapas";
import { DIRECCION_PENDIENTE, TEMPORADA } from "@/lib/constantes";
import {
  CALENDARIO_FORMATO, etiquetaParada, microcopyInscripcion, rangoFechas,
} from "@/lib/formato";
import { lineaHorario } from "@/server/adapters/publico/bloques-horarios";
import { type getEstadoBySlug } from "@/server/queries/ediciones";
import { PARTIDOS_POR_JORNADA_CARACAS } from "@/lib/formatos";
import { Boton } from "@/components/Boton";
import { EtiquetaSituacion } from "@/components/EtiquetaSituacion";
import { AvisoApertura } from "@/components/formularios/AvisoApertura";

export type Estado = NonNullable<Awaited<ReturnType<typeof getEstadoBySlug>>>;
export type Parada = Estado["ediciones"][number];

const ANCHO_MAPA = Math.ceil(ESEQUIBO.maxX) + 4;
const ESCALA_X = VENEZUELA.ancho / ANCHO_MAPA;

function unirLista(items: string[]) {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} y ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

function enlaceContacto(valor: string): string | null {
  const limpio = valor.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio)) return `mailto:${limpio}`;
  if (/^[+\d][\d\s()-]{6,}$/.test(limpio)) return `tel:${limpio.replace(/[^\d+]/g, "")}`;
  return null;
}

/** Un solo hero por estado: texto a la izquierda y mapa completo de Venezuela a la derecha. */
export function HeroEstado({ estado }: { estado: Estado }) {
  const n = estado.ediciones.length;

  const totalParadas = estado.totalParadas;
  const textoParada =
    n > 0
      ? `Parada ${unirLista(estado.ediciones.map((e) => `${e.orden}/${totalParadas}`))}`
      : null;

  const tituloEdicion =
    n === 1
      ? `LEP ${estado.nombre} - ${estado.totalEdicionesHistorico}.ª edición`
      : n > 1
        ? `LEP ${estado.nombre} - ${unirLista(estado.ediciones.map((e) => `${e.numero}.ª`))} edición`
        : `LEP ${estado.nombre}`;

  const coord = CIUDADES[estado.slug];
  const punto = coord ? proyectar(VENEZUELA, coord.lat, coord.lng) : null;

  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#071026] via-[#132668] to-[#1a3e9e] text-blanco">
      {/* Planos geométricos diagonales y malla de puntos (mismo lenguaje visual del Heroe) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <svg viewBox="0 0 1440 420" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <pattern id={`puntosEstado-${estado.slug}`} width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.15" fill="#ffffff" fillOpacity="0.14" />
            </pattern>
          </defs>
          <polygon points="820,0 1440,0 1440,420 620,420" fill="#1e45ae" fillOpacity="0.28" />
          <polygon points="1080,0 1440,0 1440,420 880,420" fill="#091530" fillOpacity="0.45" />
          <line x1="818" y1="0" x2="618" y2="420" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.4" />
          <rect x="1080" y="0" width="360" height="420" fill={`url(#puntosEstado-${estado.slug})`} />
        </svg>
      </div>

      {/* Contenido principal: texto alineado a la izquierda, mapa completo a la derecha */}
      <div className="contenedor-estado relative z-10 grid items-center gap-8 py-10 sm:py-12 md:grid-cols-[minmax(0,1fr)_auto] md:gap-10 lg:py-14">
        <div className="text-left">
          <p className="t-antetitulo text-[#c3e72e]">
            Temporada {TEMPORADA}
            {textoParada ? ` - ${textoParada}` : ""}
          </p>
          <h1 className="mt-3 font-display text-3xl leading-[1.08] font-black tracking-tight text-white uppercase sm:text-4xl lg:text-5xl">
            {tituloEdicion}
          </h1>
          {n === 0 && (
            <p className="mt-3 text-sm font-medium text-white/85 sm:text-base">
              Próximas paradas por anunciar
            </p>
          )}
        </div>

        {/* Mapa completo de Venezuela + Esequibo a la derecha, solo con el punto de este estado */}
        <div
          aria-hidden
          className="relative mx-auto w-[260px] shrink-0 sm:w-[300px] md:mx-0 md:w-[320px] lg:w-[360px]"
        >
          <svg
            viewBox={`0 0 ${ANCHO_MAPA} ${VENEZUELA.alto}`}
            className="block h-auto w-full overflow-visible"
            fill="none"
          >
            <path
              d={VENEZUELA_UNIDA}
              className="fill-[#071026]/55 stroke-[#c3e72e]/90"
              strokeWidth="1.8"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {punto && (
            <span
              className="absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center"
              style={{ left: `${punto.x * ESCALA_X}%`, top: `${punto.y}%` }}
            >
              <span className="absolute size-8 rounded-full bg-[#c3e72e]/45 motion-safe:animate-ping" />
              <span className="relative size-4 rounded-full bg-[#c3e72e] ring-[3px] ring-white" />
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

/** Tarjeta unificada de una edición (se adapta a 1 columna ancha o grid de 2 columnas). */
export function TarjetaEdicion({
  estado,
  parada,
  sola,
}: {
  estado: Estado;
  parada: Parada;
  sola: boolean;
}) {
  const calendario = CALENDARIO_FORMATO[parada.formato];
  const abierta = parada.situacion === "INSCRIPCIONES_ABIERTAS";
  const cerrada = parada.situacion === "INSCRIPCIONES_CERRADAS";
  const enJuegoOFin = parada.situacion === "EN_JUEGO" || parada.situacion === "FINALIZADA";
  const sede = parada.sede;
  const titulo = estado.ediciones.length > 1 ? etiquetaParada(parada) : `${parada.ciudad} · ${parada.numero}.ª edición`;

  const filas: [string, ReactNode][] = [
    [
      "Sede",
      sede?.url ? (
        <a
          href={sede.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-real underline underline-offset-2"
        >
          {sede.nombre} ↗
        </a>
      ) : (
        (sede?.nombre ?? "Sede por confirmar")
      ),
    ],
    ["Fechas", rangoFechas(parada.fechaInicio, parada.fechaFin)],
    ["Días", parada.formato === "CARACAS" ? "Solo los sábados" : calendario.dias],
    ["Horario", lineaHorario(parada.formato)],
    [
      "Partidos",
      parada.formato === "CARACAS"
        ? `${PARTIDOS_POR_JORNADA_CARACAS} por equipo cada sábado`
        : `${parada.partidosGarantizados} garantizados por equipo`,
    ],
  ];

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco p-6 text-marino shadow-[0_12px_36px_rgb(15_33_71/0.09)] sm:p-7 ${
        sola ? "mx-auto w-full max-w-4xl lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10" : "h-full"
      }`}
    >
      <div className="flex flex-col">
        {!sola ? (
          <div className="flex items-center gap-4 sm:gap-5">
            <div
              aria-hidden={!sede?.logoUrl}
              className={`grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-blanco sm:size-24 ${
                sede?.logoUrl ? "p-1.5" : "border-2 border-dashed border-marino/15 p-3"
              }`}
            >
              {sede?.logoUrl && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={sede.logoUrl} alt={`Logo de ${sede.nombre}`} className="size-full object-contain" />
                </>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <EtiquetaSituacion situacion={parada.situacion} />
              <h2 className="mt-2 font-display text-2xl leading-tight font-black tracking-tight text-marino uppercase sm:text-[26px]">
                {titulo}
              </h2>
              <p className="mt-1 text-xs font-bold tracking-wide text-texto/75 uppercase">
                {calendario.nombre}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl leading-tight font-black tracking-tight text-marino uppercase sm:text-[26px]">
                {titulo}
              </h2>
              <p className="mt-1 text-xs font-bold tracking-wide text-texto/75 uppercase">
                {calendario.nombre}
              </p>
            </div>
            <EtiquetaSituacion situacion={parada.situacion} />
          </div>
        )}

        <dl className="mt-5 border-t border-marino/10">
          {filas.map(([nombre, valor]) => (
            <div
              key={nombre}
              className="flex justify-between gap-4 border-b border-marino/8 py-3 text-sm"
            >
              <dt className="font-semibold text-texto/70">{nombre}</dt>
              <dd className="text-right font-bold text-marino">{valor}</dd>
            </div>
          ))}
        </dl>

        {parada.categorias.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-texto/70">Categorías:</span>
            {parada.categorias.map((c) => (
              <span
                key={c.id}
                className="inline-flex rounded-full border border-marino/12 bg-gris px-2.5 py-0.5 text-xs font-bold text-marino"
              >
                {c.nombre}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className={`flex flex-col ${sola ? "mt-6 lg:mt-0 lg:justify-center lg:border-l lg:border-marino/10 lg:pl-8" : "mt-6 justify-end"}`}>
        {sola && (
          <div
            aria-hidden={!sede?.logoUrl}
            className={`mx-auto mb-6 grid size-36 place-items-center overflow-hidden rounded-full bg-blanco ${
              sede?.logoUrl ? "p-2" : "border-2 border-dashed border-marino/15 p-4"
            }`}
          >
            {sede?.logoUrl && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sede.logoUrl} alt={`Logo de ${sede.nombre}`} className="size-full object-contain" />
              </>
            )}
          </div>
        )}
        {abierta ? (
          <>
            <Boton href={`/inscripcion?estado=${estado.slug}`} className="w-full">
              Inscribe a tu equipo
            </Boton>
            <p className="mt-3 text-center text-xs leading-relaxed text-texto/80">
              {microcopyInscripcion(parada)}
            </p>
          </>
        ) : cerrada ? (
          <>
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="t-boton inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-full border border-marino/15 bg-gris px-5 text-[13px] text-marino/45"
            >
              Inscripciones cerradas
            </button>
            <p className="mt-2.5 text-center text-xs text-texto/70">
              Si ya te inscribiste, entra al portal de equipos.
            </p>
          </>
        ) : enJuegoOFin ? (
          <>
            <Boton href="/equipo/login" variante="marino" className="w-full">
              Iniciar sesión (equipos)
            </Boton>
            <p className="mt-2.5 text-center text-xs text-texto/70">
              Resultados y tabla disponibles solo para equipos inscritos.
            </p>
          </>
        ) : (
          <AvisoApertura estado={estado.slug} ciudad={parada.ciudad} cerrada={false} />
        )}

        <p className="mt-4 text-center text-xs">
          <Link href="/#bases" className="font-bold text-real underline underline-offset-2">
            {`¿Cómo se juega en ${estado.nombre}?`}
          </Link>
        </p>
      </div>

      {/* Bloque Cómo llegar / Sede integrado dentro de la ficha */}
      <div className={`mt-6 border-t border-marino/10 pt-5 ${sola ? "lg:col-span-2 lg:mt-2 lg:pt-6" : ""}`}>
        <p className="t-antetitulo text-lima-oscuro">Cómo llegar</p>
        {!sede ? (
          <p className="mt-2 text-sm text-texto/80">Sede por confirmar. Publicaremos la ubicación exacta apenas esté definida.</p>
        ) : (
          <div className={`mt-3 flex flex-col gap-4 ${sola ? "sm:flex-row sm:items-center sm:justify-between sm:gap-8" : ""}`}>
            <div className="min-w-0">
              <div>
                <h3 className="text-lg leading-tight font-extrabold text-marino uppercase">{sede.nombre}</h3>
                <p className="mt-0.5 text-sm text-texto/80">
                  {sede.direccion ?? DIRECCION_PENDIENTE} · {parada.ciudad}, estado {estado.nombre}
                </p>
              </div>

              {(sede.canchas || sede.estacionamiento || sede.contacto) && (
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-marino">
                  {sede.canchas ? (
                    <span className="rounded-full border border-marino/12 bg-gris px-2.5 py-0.5">
                      {sede.canchas} {sede.canchas === 1 ? "cancha" : "canchas"}
                    </span>
                  ) : null}
                  {sede.estacionamiento && (
                    <span className="rounded-full border border-marino/12 bg-gris px-2.5 py-0.5">
                      Estacionamiento: {sede.estacionamiento}
                    </span>
                  )}
                  {sede.contacto && (() => {
                    const href = enlaceContacto(sede.contacto);
                    return href ? (
                      <a
                        href={href}
                        className="rounded-full border border-marino/12 bg-gris px-2.5 py-0.5 text-real underline underline-offset-2 hover:bg-marino/5"
                      >
                        {sede.contacto}
                      </a>
                    ) : (
                      <span className="rounded-full border border-marino/12 bg-gris px-2.5 py-0.5">
                        {sede.contacto}
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>

            {(sede.mapaUrl || sede.url) && (
              <div className={`flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2.5 ${sola ? "sm:flex-col sm:items-end" : ""}`}>
                {sede.mapaUrl && (
                  <Boton
                    href={sede.mapaUrl}
                    variante="contorno"
                    className="min-h-10 px-4 text-xs"
                  >
                    Abrir en Google Maps ↗
                  </Boton>
                )}
                {sede.url && (
                  <a
                    href={sede.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-real underline underline-offset-2"
                  >
                    Sitio web / Instagram ↗
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

/** Grilla de ediciones de un estado: 1 tarjeta ancha o 2 columnas lado a lado. */
export function EdicionesEstado({ estado }: { estado: Estado }) {
  if (estado.ediciones.length === 0) return null;
  const sola = estado.ediciones.length === 1;
  return (
    <section className="sobre-claro relative isolate overflow-hidden bg-gradient-to-b from-white via-[#f8fafc] to-[#f1f5f9] py-14 md:py-16">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage: "radial-gradient(rgba(22,41,110,0.08) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="absolute -top-24 -right-24 size-[420px] rounded-full bg-[#c3e72e]/[0.14] blur-[110px]" />
        <div className="absolute -bottom-24 -left-24 size-[420px] rounded-full bg-[#c3e72e]/[0.12] blur-[110px]" />
        <div className="absolute top-1/2 left-1/2 size-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1e45ae]/[0.05] blur-[120px]" />
      </div>
      <div className="contenedor-estado relative z-10">
        <div className={sola ? "" : "grid items-stretch gap-6 lg:grid-cols-2"}>
          {estado.ediciones.map((parada) => (
            <TarjetaEdicion key={parada.id} estado={estado} parada={parada} sola={sola} />
          ))}
        </div>
      </div>
    </section>
  );
}
