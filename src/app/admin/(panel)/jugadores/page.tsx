import { Suspense } from "react";
import { PanelJugadores } from "@/components/admin/jugadores/PanelJugadores";
import { EmptyState, SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { soloLecturaParaMesa } from "@/lib/fase2/ui";
import { equiposDeParada, opcionesParaAsignar } from "@/server/adapters/panel/equipos";
import { resolverParadaActiva } from "@/server/adapters/panel/parada";

export const metadata = { title: "Jugadores" };

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const { sesion, edicion } = await resolverParadaActiva(q);
  if (!edicion) {
    return (
      <EmptyState
        titulo="Aún no hay paradas"
        descripcion="Cuando exista una parada, aquí verás los jugadores de sus equipos."
      />
    );
  }

  const [equipos, opciones] = await Promise.all([
    equiposDeParada(edicion.id),
    opcionesParaAsignar(edicion.id),
  ]);

  return (
    <>
      <Titulo sub="Jugadores de la edición seleccionada. Haz clic en cualquier jugador para editar su ficha completa. La categoría LEP es privada de Admin y Mesa técnica.">
        Jugadores
      </Titulo>
      <PanelJugadores
        // Cambiar de parada reinicia filtros, equipo seleccionado y modal abierto.
        key={edicion.id}
        equipos={equipos}
        categorias={opciones.categorias}
        soloLectura={soloLecturaParaMesa(sesion.rol, edicion.situacion)}
      />
    </>
  );
}

export default function JugadoresPage({ searchParams }: PageProps<"/admin/jugadores">) {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
