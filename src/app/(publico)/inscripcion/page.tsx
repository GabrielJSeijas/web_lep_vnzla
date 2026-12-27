import type { Metadata } from "next";
import { Suspense } from "react";
import { FormInscripcion } from "@/components/formularios/FormInscripcion";
import { MarcoFormulario } from "@/components/formularios/MarcoFormulario";
import { getCategorias } from "@/server/queries/catalogos";
import { getEdicionesInscribibles } from "@/server/queries/ediciones";

export const metadata: Metadata = {
  title: "Inscribe a tu equipo",
  description: "Inscribe a tu empresa en la temporada 2027 de la LEP. Son dos minutos.",
};

async function Formulario({ searchParams }: { searchParams: PageProps<"/inscripcion">["searchParams"] }) {
  const [{ estado }, paradas, categorias] = await Promise.all([
    searchParams,
    getEdicionesInscribibles(),
    getCategorias(),
  ]);
  const slug = typeof estado === "string" ? estado : undefined;
  return <FormInscripcion key={slug} paradas={paradas} categorias={categorias} estadoInicial={slug} />;
}

export default function PaginaInscripcion({ searchParams }: PageProps<"/inscripcion">) {
  return (
    <MarcoFormulario
      antetitulo="Temporada 2027"
      titulo="Inscribe a tu equipo"
      descripcion="Son dos minutos. Te escribimos por WhatsApp para confirmar la categoría y coordinar el pago."
    >
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </MarcoFormulario>
  );
}
