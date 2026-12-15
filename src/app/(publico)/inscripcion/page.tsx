import type { Metadata } from "next";
import { Suspense } from "react";
import { BloqueInscripcion } from "@/app/(publico)/_secciones/BloqueInscripcion";

export const metadata: Metadata = {
  title: "Preinscribe a tu equipo",
  description: "Preinscribe a tu empresa en la temporada 2027 de la LEP. Son dos minutos.",
};

async function Formulario({ searchParams }: { searchParams: PageProps<"/inscripcion">["searchParams"] }) {
  const { estado } = await searchParams;
  const slug = typeof estado === "string" ? estado : undefined;
  return <BloqueInscripcion key={slug} estadoInicial={slug} />;
}

export default function PaginaInscripcion({ searchParams }: PageProps<"/inscripcion">) {
  return (
    <div className="min-h-[70vh] bg-gris">
      <Suspense>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
