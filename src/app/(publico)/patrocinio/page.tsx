import type { Metadata } from "next";
import { Suspense } from "react";
import { FormPatrocinio } from "@/components/formularios/FormPatrocinio";
import { MarcoFormulario } from "@/components/formularios/MarcoFormulario";
import { getEstadosConEdiciones } from "@/server/queries/ediciones";

export const metadata: Metadata = {
  title: "Patrocina la liga",
  description: "Lleva tu marca a la cancha. Armamos la propuesta según tus ciudades y objetivos.",
};

async function Formulario() {
  const estados = await getEstadosConEdiciones();
  return <FormPatrocinio ciudades={estados.flatMap((e) => e.ediciones[0]?.ciudad ?? [])} />;
}

export default function PaginaPatrocinio() {
  return (
    <MarcoFormulario
      antetitulo="Patrocinio · Temporada 2027"
      titulo="Lleva tu marca a la cancha"
      descripcion="Siete ciudades, empresas que ya están y un informe al cierre con lo que tu marca consiguió. Cada propuesta se arma según tus objetivos."
    >
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
        <Formulario />
      </Suspense>
    </MarcoFormulario>
  );
}
