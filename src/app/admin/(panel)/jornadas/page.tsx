import { Suspense } from "react";
import { EmptyState, SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { TableroJornadasView } from "@/components/jornadas/TableroJornadasView";
import { resolverParadaActiva } from "@/server/adapters/panel/parada";
import { obtenerTableroJornadas } from "@/server/adapters/jornadas";

export const metadata = { title: "Jornadas" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/admin/jornadas">["searchParams"] }) {
  const { edicion } = await resolverParadaActiva(await searchParams);
  if (!edicion) return <EmptyState titulo="Aún no hay paradas" descripcion="Cuando exista una parada, aquí armarás sus jornadas." />;

  const tablero = await obtenerTableroJornadas(edicion.id);
  if (!tablero) {
    return <EmptyState titulo="Jornadas aún no está disponible" descripcion="Estará activo cuando se integre el guardado de la programación." />;
  }
  return (
    <>
      <Titulo sub="Arma a mano qué equipos juegan en cada cancha y bloque. Al publicar, Torneo usa esta grilla.">Jornadas</Titulo>
      <TableroJornadasView key={`${edicion.id}:${tablero.estado}`} inicial={tablero} edicionId={edicion.id} edicionFinalizada={edicion.situacion === "FINALIZADA"} />
    </>
  );
}

export default function Jornadas({ searchParams }: PageProps<"/admin/jornadas">) {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
