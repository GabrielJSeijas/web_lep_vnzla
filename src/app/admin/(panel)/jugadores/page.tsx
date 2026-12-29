import { Suspense } from "react";
import { PanelJugadores } from "@/components/admin/jugadores/PanelJugadores";
import { SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarBaseGlobalJugadores } from "@/server/queries/admin/jugadores";

export const metadata = { title: "Jugadores" };

async function Contenido() {
  await requirePanel(["ADMIN", "MESA_TECNICA"]);
  const { grupos, ediciones, totalRegistros } = await listarBaseGlobalJugadores();

  return (
    <>
      <Titulo sub="Base alfabética de jugadores entre todas las ediciones. La categoría LEP es estrictamente privada de Admin y Mesa técnica.">
        Jugadores
      </Titulo>
      <PanelJugadores
        gruposIniciales={grupos}
        ediciones={ediciones}
        totalRegistros={totalRegistros}
      />
    </>
  );
}

export default function JugadoresPage() {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido />
    </Suspense>
  );
}
