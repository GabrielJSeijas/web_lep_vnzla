import type { Metadata } from "next";
import { Suspense } from "react";
import { Encabezado } from "@/components/Encabezado";
import { FormBolsa } from "@/components/formularios/FormBolsa";
import { getCategorias } from "@/server/queries/catalogos";
import { getEstadosConEdiciones } from "@/server/queries/ediciones";

export const metadata: Metadata = {
  title: "Bolsa de jugadores",
  description: "¿Te falta un jugador o te falta un equipo? Publícate y te contactan directo.",
};

async function Formularios({ searchParams }: { searchParams: PageProps<"/bolsa">["searchParams"] }) {
  const [{ tipo }, estados, categorias] = await Promise.all([
    searchParams,
    getEstadosConEdiciones(),
    getCategorias(),
  ]);
  const inicial = tipo === "jugador" ? "BUSCO_JUGADOR" : "BUSCO_EQUIPO";
  return (
    <FormBolsa
      key={inicial}
      tipoInicial={inicial}
      estados={estados.map((e) => ({ valor: e.slug, etiqueta: e.nombre }))}
      categorias={categorias.map((c) => ({ valor: c.codigo, etiqueta: c.nombre }))}
    />
  );
}

export default function PaginaBolsa({ searchParams }: PageProps<"/bolsa">) {
  return (
    <>
      <Encabezado titulo="Bolsa de jugadores">
        <p className="t-texto text-blanco/85">Publícate aquí y te contactan directo.</p>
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
