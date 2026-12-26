import type { ReactNode } from "react";
import { TEMPORADA } from "@/lib/constantes";
import {
  CALENDARIO_FORMATO, fechaLarga, microcopyInscripcion, rangoFechas, textoPrecio,
} from "@/lib/formato";
import { bloquesHorarios } from "@/server/adapters/publico/bloques-horarios";
import { getSiguienteParada, type getEstadoBySlug } from "@/server/queries/ediciones";
import Link from "next/link";
import { PARTIDOS_POR_JORNADA_CARACAS } from "@/lib/formatos";
import { Boton } from "@/components/Boton";
import { Encabezado } from "@/components/Encabezado";
import { EtiquetaSituacion } from "@/components/EtiquetaSituacion";
import { AvisoApertura } from "@/components/formularios/AvisoApertura";

export type Estado = NonNullable<Awaited<ReturnType<typeof getEstadoBySlug>>>;
export type Parada = Estado["ediciones"][number];

export const cupoLleno = (p: Parada) => p.cupoEquipos !== null && p.equipos.length >= p.cupoEquipos;

export function EncabezadoParada({ estado, parada, primera }: { estado: Estado; parada: Parada; primera: boolean }) {
  return (
    <Encabezado
      antetitulo={`Temporada ${TEMPORADA} · Parada ${parada.orden} de ${estado.totalParadas}`}
      titulo={`LEP ${estado.nombre}`}
      subtitulo={[
        estado.ediciones.length > 1 ? `${parada.ciudad}, ${parada.numero}.ª edición` : parada.ciudad,
        rangoFechas(parada.fechaInicio, parada.fechaFin),
        parada.sede?.nombre ?? "Sede por confirmar",
      ].join(" · ")}
      foto={estado.fotoUrl}
      nivel={primera ? "h1" : "h2"}
      preload={primera}
    >
      <EtiquetaSituacion situacion={parada.situacion} />
    </Encabezado>
  );
}

async function CupoCompleto({ parada }: { parada: Parada }) {
  const siguiente = await getSiguienteParada(parada.fechaInicio);
  return (
    <p className="text-center text-sm font-bold">
      Cupo completo para esta parada.
      {siguiente && ` La próxima es ${siguiente.ciudad}, el ${fechaLarga(siguiente.fechaInicio)}.`}
    </p>
  );
}

export async function DatosParada({ estado, parada }: { estado: Estado; parada: Parada }) {
  const calendario = CALENDARIO_FORMATO[parada.formato];
  const bloques = bloquesHorarios(parada.formato);
  const lleno = cupoLleno(parada);
  const abierta = parada.situacion === "INSCRIPCIONES_ABIERTAS";
  const enlace = parada.sede?.url;
  const filas: [string, ReactNode][] = [
    [
      "Sede",
      enlace ? (
        <a href={enlace} target="_blank" rel="noopener noreferrer" className="text-real underline underline-offset-2">
          {parada.sede!.nombre} ↗
        </a>
      ) : (
        (parada.sede?.nombre ?? "Sede por confirmar")
      ),
    ],
    ["Fechas", rangoFechas(parada.fechaInicio, parada.fechaFin)],
    ["Días", parada.formato === "CARACAS" ? "Solo los sábados" : calendario.dias],
    ["Horario", calendario.horario],
    ["Bloques horarios", bloques ? bloques.join(" · ") : "Por confirmar"],
    [
      "Partidos",
      parada.formato === "CARACAS"
        ? `${PARTIDOS_POR_JORNADA_CARACAS} por equipo cada sábado`
        : `${parada.partidosGarantizados} garantizados por equipo`,
    ],
    ["Categorías", parada.categorias.map((c) => c.nombre).join(" · ")],
    ...(parada.cierreInscripciones ? [["Cierre", fechaLarga(parada.cierreInscripciones)] as [string, ReactNode]] : []),
  ];

  return (
    <section className="sobre-claro py-16">
      <div className="contenedor-estado grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_449px] lg:gap-14">
        <div>
          <p className="t-antetitulo text-lima-oscuro">Cómo se juega aquí</p>
          {/* Título por fecha con número de edición. TODO(confirmar): D-6, fechas de Caracas 2027. */}
          <h2 className="mt-3 text-[28px] leading-tight font-extrabold uppercase">
            {fechaLarga(parada.fechaInicio)} · {parada.numero}.ª edición
          </h2>
          <p className="mt-2 text-sm font-bold text-texto/80">{calendario.nombre}</p>
          <p className="mt-5 text-[17px] leading-[1.7] text-texto md:text-lg">
            Las reglas, el formato y cómo se arma la competencia están en{" "}
            <Link href="/bases" className="font-bold text-real underline underline-offset-2">Fórmula LEP</Link>.
          </p>
          <p className="mt-4 text-[17px] leading-[1.7] font-bold text-texto md:text-lg">{textoPrecio(parada)}</p>
          {parada.cierreInscripciones && (
            <p className="mt-4 text-texto">Las inscripciones cierran el {fechaLarga(parada.cierreInscripciones)}</p>
          )}
        </div>

        <div className="rounded-2xl bg-blanco p-5 shadow-[0_10px_40px_rgb(22_41_110/0.1)] sm:p-7">
          <dl>
            {filas.map(([nombre, valor]) => (
              <div key={nombre} className="flex justify-between gap-4 border-b border-marino/8 px-1 py-3.5 text-sm sm:px-4">
                <dt className="font-semibold text-texto/70">{nombre}</dt>
                <dd className="text-right font-bold">{valor}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5">
            {abierta && !lleno ? (
              <>
                <Boton href={`/inscripcion?estado=${estado.slug}`} className="w-full px-3!">
                  Inscribe a tu equipo en {parada.ciudad}
                </Boton>
                <p className="mt-3 text-center text-xs leading-relaxed text-texto/80">{microcopyInscripcion(parada)}</p>
              </>
            ) : (
              <div className="flex flex-col gap-4">
                {lleno && <CupoCompleto parada={parada} />}
                <AvisoApertura
                  estado={estado.slug}
                  ciudad={parada.ciudad}
                  cerrada={parada.situacion === "EN_JUEGO" || parada.situacion === "FINALIZADA"}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
