import type { Metadata } from "next";
import { Suspense } from "react";
import { AccesoEquipos } from "@/components/AccesoEquipos";
import { EdicionesPrevias } from "@/components/EdicionesPrevias";
import { FranjaBolsa } from "@/components/portada/Bolsa";
import { ComoFunciona } from "@/components/portada/ComoFunciona";
import { BloqueEtapa } from "./_secciones/etapas";
import { UltimosResultados } from "./_secciones/portada/EmpresasYResultados";
import { Heroe } from "./_secciones/portada/Heroe";
import { Intercambio } from "@/components/portada/Intercambio";
import { Lepworking } from "@/components/portada/Lepworking";
import { MarcasJuntas } from "@/components/portada/MarcasJuntas";
import { Cierre, Preguntas } from "@/components/portada/PreguntasYCierre";
import { QueIncluye } from "@/components/portada/QueIncluye";
import { QuienesSomos } from "@/components/portada/QuienesSomos";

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
      <AccesoEquipos banda /> {/* fijo: acceso al portal de equipos */}
      <Suspense>
        <BloqueEtapa /> {/* Fórmula LEP o Cuadro de Honor según etapa */}
      </Suspense>
      <QuienesSomos /> {/* 6 */}
      <ComoFunciona /> {/* 7 */}
      <QueIncluye /> {/* 8 */}
      <Lepworking /> {/* 11 */}
      <FranjaBolsa /> {/* 12 */}
      <Suspense>
        <UltimosResultados /> {/* 14 */}
      </Suspense>
      <Suspense>
        <EdicionesPrevias />
      </Suspense>
      <Preguntas /> {/* 15 */}
      <Suspense>
        <MarcasJuntas /> {/* los tres carruseles juntos, al final */}
      </Suspense>
      <Cierre /> {/* 16 */}
    </>
  );
}
