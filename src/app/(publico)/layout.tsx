import { Suspense, type ReactNode } from "react";
import { BotonWhatsApp } from "@/components/BotonWhatsApp";
import { obtenerConfigWeb } from "@/server/queries/config";
import { BarraSuperior } from "@/components/BarraSuperior";
import { Pie } from "@/components/Pie";

async function Barra() {
  const { etapa } = await obtenerConfigWeb();
  return <BarraSuperior accesoEquipos={etapa === "IN_SEASON"} />;
}

// Marco del sitio público. El panel (/admin) no lo lleva.
export default function LayoutPublico({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<BarraSuperior />}>
        <Barra />
      </Suspense>
      <main className="flex-1">{children}</main>
      <Pie />
      <BotonWhatsApp />
    </>
  );
}
