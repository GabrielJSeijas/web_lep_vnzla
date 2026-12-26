import type { Metadata } from "next";
import { Suspense } from "react";
import { EdicionesPrevias } from "@/components/EdicionesPrevias";
import { FranjaBolsa } from "@/components/portada/Bolsa";
import { ComoFunciona } from "@/components/portada/ComoFunciona";
import { BloqueEtapa } from "./_secciones/etapas";
import { Empresas, UltimosResultados } from "./_secciones/portada/EmpresasYResultados";
import { Heroe } from "./_secciones/portada/Heroe";
import { Intercambio } from "@/components/portada/Intercambio";
import { Lepworking } from "@/components/portada/Lepworking";
import { Aliados, Patrocinantes } from "./_secciones/portada/Patrocinantes";
import { Cierre, Preguntas } from "@/components/portada/PreguntasYCierre";
import { QueIncluye } from "@/components/portada/QueIncluye";
import { QuienesSomos } from "@/components/portada/QuienesSomos";
import { Tarjetas } from "@/components/portada/Tarjetas";

export const metadata: Metadata = {
  title: { absolute: "LEP · Liga Empresarial de Pádel de Venezuela · Temporada 2027" },
  description:
    "La liga empresarial de pádel de Venezuela. Elige dónde juega tu empresa.",
};

// La barra superior (1) y el pie (17) vienen del layout.
export default function Portada() {
  return (
    <>
      <Heroe /> {/* 2 */}
      <Intercambio /> {/* 3 */}
      <Suspense>
        <BloqueEtapa /> {/* según la etapa: acceso de equipos o Cuadro de Honor */}
      </Suspense>
      <QuienesSomos /> {/* 6 */}
      <ComoFunciona /> {/* 7 */}
      <QueIncluye /> {/* 8 */}
      <Suspense>
        <Patrocinantes /> {/* 9 */}
      </Suspense>
      <Tarjetas /> {/* 10 */}
      <Lepworking /> {/* 11 */}
      <FranjaBolsa /> {/* 12 */}
      <Suspense>
        <Aliados />
      </Suspense>
      <Suspense>
        <Empresas /> {/* 13 */}
      </Suspense>
      <Suspense>
        <UltimosResultados /> {/* 14 */}
      </Suspense>
      <Suspense>
        <EdicionesPrevias />
      </Suspense>
      <Preguntas /> {/* 15 */}
      <Cierre /> {/* 16 */}
    </>
  );
}
