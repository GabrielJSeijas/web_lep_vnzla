import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BolsaEstado, ComoLlegar } from "@/app/(publico)/_secciones/estado/BolsaYLlegada";
import { EdicionesEstado, HeroEstado } from "@/app/(publico)/_secciones/estado/DatosParada";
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

  return (
    <>
      <HeroEstado estado={estado} />
      <EdicionesEstado estado={estado} />
      <ComoLlegar estado={estado} />
      {/* Solo Caracas tiene ediciones previas: son las mismas tarjetas 3D del home. */}
      {slug === "caracas" && (
        <Suspense>
          <EdicionesPrevias />
        </Suspense>
      )}
      <BolsaEstado estado={estado} />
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
