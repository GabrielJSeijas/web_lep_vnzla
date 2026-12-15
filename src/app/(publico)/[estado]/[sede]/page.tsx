import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Boton } from "@/components/Boton";
import { Encabezado } from "@/components/Encabezado";
import { enlaceMapa, MapaPendiente } from "@/app/(publico)/_secciones/estado/BolsaYLlegada";
import { DIRECCION_PENDIENTE } from "@/lib/constantes";
import { getSede } from "@/server/queries/catalogos";

export const metadata: Metadata = {
  title: "Sede",
  description: "Dirección y cómo llegar a la sede de la parada de la LEP.",
};

async function Sede({ params }: { params: PageProps<"/[estado]/[sede]">["params"] }) {
  const { estado, sede: slug } = await params;
  const sede = await getSede(estado, slug);
  if (!sede) notFound();

  return (
    <>
      <Encabezado
        antetitulo={`${sede.estado.nombre} · ${sede.ciudad}`}
        titulo={sede.nombre}
        subtitulo={sede.direccion ?? DIRECCION_PENDIENTE}
      />
      <section className="sobre-claro py-16">
        <div className="contenedor-estado flex flex-col items-start gap-8">
          <div className="w-full">
            <MapaPendiente />
          </div>
          {/* TODO cliente: fotos de las canchas. */}
          {sede.canchas && <p className="text-texto">{sede.canchas} canchas</p>}
          {sede.estacionamiento && <p className="text-texto">{sede.estacionamiento}</p>}
          <Boton href={enlaceMapa(`${sede.nombre}, ${sede.ciudad}, Venezuela`)}>Cómo llegar</Boton>
        </div>
      </section>
    </>
  );
}

export default function PaginaSede({ params }: PageProps<"/[estado]/[sede]">) {
  return (
    <Suspense fallback={<div className="fondo-foto min-h-screen" />}>
      <Sede params={params} />
    </Suspense>
  );
}
