import type { Metadata } from "next";
import { Suspense } from "react";
import { Encabezado } from "@/components/Encabezado";
import { FormPatrocinio } from "@/components/formularios/FormPatrocinio";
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
    <>
      <Encabezado titulo="Lleva tu marca a la cancha">
        <p className="t-texto text-blanco/85">
          Siete ciudades, empresas que ya están y un informe al cierre con lo que tu
          marca consiguió. Cada propuesta se arma según las ciudades y los objetivos de
          la marca.
        </p>
      </Encabezado>
      <section className="sobre-claro bg-gris px-6 py-16">
        <div className="mx-auto max-w-[760px]">
          <Suspense>
            <Formulario />
          </Suspense>
        </div>
      </section>
    </>
  );
}
