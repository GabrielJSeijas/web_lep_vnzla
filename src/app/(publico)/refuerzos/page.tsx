import type { Metadata } from "next";
import { Suspense } from "react";
import { FormBolsa } from "@/components/formularios/FormBolsa";
import { MarcoFormulario } from "@/components/formularios/MarcoFormulario";
import { PREGUNTA_REFUERZOS } from "@/lib/constantes";
import { etiquetaEdicion } from "@/lib/formato";
import { getCategorias } from "@/server/queries/catalogos";
import { getEdicionesInscribibles } from "@/server/queries/ediciones";

export const metadata: Metadata = {
  title: "Refuerzos para equipos y jugadores",
  description: "¿Te falta un jugador o te falta un equipo? Publícate y te contactan directo.",
};

async function Formularios({ searchParams }: { searchParams: PageProps<"/refuerzos">["searchParams"] }) {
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

export default function PaginaRefuerzos({ searchParams }: PageProps<"/refuerzos">) {
  return (
    <MarcoFormulario
      antetitulo="Refuerzos"
      titulo="Refuerzos"
      descripcion={PREGUNTA_REFUERZOS}
    >
      <p className="mb-6 text-center text-[15px] font-medium text-[#5b677c]">
        Elige tu caso, completa tus datos y publica.
      </p>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
        <Formularios searchParams={searchParams} />
      </Suspense>
    </MarcoFormulario>
  );
}
