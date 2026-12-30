import Link from "next/link";
import type { ReactNode } from "react";
import { TEMPORADA } from "@/lib/constantes";
import {
  CALENDARIO_FORMATO, etiquetaParada, microcopyInscripcion, rangoFechas,
} from "@/lib/formato";
import { lineaHorario } from "@/server/adapters/publico/bloques-horarios";
import { type getEstadoBySlug } from "@/server/queries/ediciones";
import { PARTIDOS_POR_JORNADA_CARACAS } from "@/lib/formatos";
import { Boton } from "@/components/Boton";
import { Encabezado } from "@/components/Encabezado";
import { EtiquetaSituacion } from "@/components/EtiquetaSituacion";
import { AvisoApertura } from "@/components/formularios/AvisoApertura";

export type Estado = NonNullable<Awaited<ReturnType<typeof getEstadoBySlug>>>;
export type Parada = Estado["ediciones"][number];

function mesCorto(d: Date) {
  return new Intl.DateTimeFormat("es-VE", { month: "long", timeZone: "UTC" }).format(d);
}

/** Un solo hero por estado (no se repite cuando Caracas tiene 2 ediciones). */
export function HeroEstado({ estado }: { estado: Estado }) {
  const n = estado.ediciones.length;
  const meses = [...new Set(estado.ediciones.map((e) => mesCorto(e.fechaInicio)))];
  const resumen =
    n === 0
      ? "Próximas paradas por anunciar"
      : `${n} ${n === 1 ? "edición" : "ediciones"} · ${meses.join(" y ")}`;

  return (
    <Encabezado
      antetitulo={`Temporada ${TEMPORADA}`}
      titulo={`LEP ${estado.nombre}`}
      subtitulo={resumen}
      foto={estado.fotoUrl}
      nivel="h1"
      preload
    />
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
  const enlace = parada.sede?.url;
  const titulo = estado.ediciones.length > 1 ? etiquetaParada(parada) : `${parada.ciudad} · ${parada.numero}.ª edición`;

  const filas: [string, ReactNode][] = [
    [
      "Sede",
      enlace ? (
        <a
          href={enlace}
          target="_blank"
          rel="noopener noreferrer"
          className="text-real underline underline-offset-2"
        >
          {parada.sede!.nombre} ↗
        </a>
      ) : (
        (parada.sede?.nombre ?? "Sede por confirmar")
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

      <div className={`flex flex-col justify-end ${sola ? "mt-6 lg:mt-0 lg:border-l lg:border-marino/10 lg:pl-8" : "mt-6"}`}>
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
            {parada.formato === "CARACAS"
              ? "¿Cómo se juega en Caracas?"
              : "¿Cómo se juega en las regiones?"}
          </Link>
        </p>
      </div>
    </article>
  );
}

/** Grilla de ediciones de un estado: 1 tarjeta ancha o 2 columnas lado a lado. */
export function EdicionesEstado({ estado }: { estado: Estado }) {
  if (estado.ediciones.length === 0) return null;
  const sola = estado.ediciones.length === 1;
  return (
    <section className="sobre-claro bg-[#f4f6fa] py-14 md:py-16">
      <div className="contenedor-estado">
        <div className={sola ? "" : "grid items-stretch gap-6 lg:grid-cols-2"}>
          {estado.ediciones.map((parada) => (
            <TarjetaEdicion key={parada.id} estado={estado} parada={parada} sola={sola} />
          ))}
        </div>
      </div>
    </section>
  );
}
