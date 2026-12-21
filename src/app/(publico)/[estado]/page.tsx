import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment, Suspense } from "react";
import { BolsaEstado, ComoLlegar } from "@/app/(publico)/_secciones/estado/BolsaYLlegada";
import { cupoLleno, DatosParada, EncabezadoParada } from "@/app/(publico)/_secciones/estado/DatosParada";
import { EmpresasInscritas, PatrocinantesParada, TablaParada } from "@/app/(publico)/_secciones/estado/EquiposYTabla";
import { BasesCompeticion } from "@/app/(publico)/_secciones/Bases";
import { BloqueInscripcion } from "@/app/(publico)/_secciones/BloqueInscripcion";
import { EdicionesPrevias } from "@/components/EdicionesPrevias";
import { CIUDADES, SLUGS_ESTADOS } from "@/data/ciudades";
import { getEstadoBySlug } from "@/server/queries/ediciones";

// Leer `params` fuera de Suspense es a propósito (404 real): sin validación de
// navegación instantánea en esta ruta.
export const instant = false;

export function generateStaticParams() {
  return SLUGS_ESTADOS.map((estado) => ({ estado }));
}

export async function generateMetadata({ params }: PageProps<"/[estado]">): Promise<Metadata> {
  const { estado } = await params;
  const nombre = CIUDADES[estado]?.nombre;
  if (!nombre) return {};
  return {
    title: `LEP ${nombre}`,
    description: `Fechas, sede, formato e inscripciones de la parada de la LEP en ${nombre}, temporada 2027.`,
  };
}

async function Contenido({ slug }: { slug: string }) {
  const estado = await getEstadoBySlug(slug);
  if (!estado) notFound();
  const abierta = estado.ediciones.some(
    (e) => e.situacion === "INSCRIPCIONES_ABIERTAS" && !cupoLleno(e),
  );

  return (
    <>
      {estado.ediciones.map((parada, i) => (
        <Fragment key={parada.id}>
          <EncabezadoParada estado={estado} parada={parada} primera={i === 0} />
          <DatosParada estado={estado} parada={parada} />
          <PatrocinantesParada estado={estado} parada={parada} />
          <EmpresasInscritas parada={parada} />
          <TablaParada parada={parada} />
        </Fragment>
      ))}
      {abierta && <BloqueInscripcion estadoInicial={slug} titulo="h2" />}
      <Suspense>
        <BasesCompeticion />
      </Suspense>
      <Suspense>
        <EdicionesPrevias estado={slug} />
      </Suspense>
      <BolsaEstado estado={estado} />
      <ComoLlegar estado={estado} />
    </>
  );
}

export default async function PaginaEstado({ params }: PageProps<"/[estado]">) {
  const { estado } = await params;
  // Fuera de Suspense para que un slug desconocido responda 404.
  if (!SLUGS_ESTADOS.includes(estado)) notFound();
  return (
    <Suspense fallback={<div className="fondo-foto min-h-screen" />}>
      <Contenido slug={estado} />
    </Suspense>
  );
}
