import type { Metadata } from "next";
import { Suspense } from "react";
import { Encabezado } from "@/components/Encabezado";
import { FormBolsa } from "@/components/formularios/FormBolsa";
import { PREGUNTA_REFUERZOS } from "@/lib/constantes";
import { etiquetaEdicion } from "@/lib/formato";
import { getCategorias } from "@/server/queries/catalogos";
import { getEdicionesInscribibles } from "@/server/queries/ediciones";

export const metadata: Metadata = {
  title: "Refuerzos para equipos y jugadores",
  description: "¿Te falta un jugador o te falta un equipo? Publícate y te contactan directo.",
};

async function Formularios({ searchParams }: { searchParams: PageProps<"/bolsa">["searchParams"] }) {
  const [{ tipo }, ediciones, categorias] = await Promise.all([
    searchParams,
    getEdicionesInscribibles(),
    getCategorias(),
  ]);
  const inicial = tipo === "jugador" ? "BUSCO_JUGADOR" : "BUSCO_EQUIPO";
  return (
    <FormBolsa
      key={inicial}
      tipoInicial={inicial}
      ediciones={ediciones.map((e) => ({ valor: String(e.id), etiqueta: etiquetaEdicion(e) }))}
      categorias={categorias.map((c) => ({ valor: c.codigo, etiqueta: c.nombre }))}
    />
  );
}

export default function PaginaBolsa({ searchParams }: PageProps<"/bolsa">) {
  return (
    <>
      <Encabezado titulo="Refuerzos">
        <p className="t-texto max-w-2xl text-blanco/85">{PREGUNTA_REFUERZOS}</p>
      </Encabezado>
      {/* El listado público sale en la página de cada estado. */}
      <section className="sobre-claro px-6 py-16">
        <div className="mx-auto max-w-[760px]">
          <p className="mb-6 text-center text-[17px] text-texto">
            Elige tu caso, completa tus datos y publica.
          </p>
          <Suspense>
            <Formularios searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
    </>
  );
}
