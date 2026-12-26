import { Suspense } from "react";
import { EmptyState, SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { ArmarTorneoView } from "@/components/admin/armar-torneo/ArmarTorneoView";
import { obtenerEstadoArmadoTorneo } from "@/server/adapters/armar-torneo";
import { resolverParadaActiva } from "@/server/adapters/panel/parada";
import { requirePanel } from "@/server/auth/guardas";

export const metadata = { title: "Armar torneo" };

type SearchParamsArmar = Promise<Record<string, string | string[] | undefined>>;

async function Contenido({
  searchParams,
}: {
  searchParams: SearchParamsArmar;
}) {
  // Exclusivo para ADMIN: Mesa Técnica es redirigida automáticamente.
  await requirePanel(["ADMIN"]);

  const { edicion } = await resolverParadaActiva(await searchParams);
  if (!edicion) {
    return (
      <EmptyState
        titulo="Aún no hay paradas"
        descripcion="Crea una parada para poder armar sus grupos y jornadas."
      />
    );
  }

  const estado = await obtenerEstadoArmadoTorneo(edicion.id);
  if (!estado) {
    return (
      <EmptyState
        titulo="Parada no encontrada"
        descripcion="No se pudo cargar la información de la parada seleccionada."
      />
    );
  }

  if (estado.formato !== "CARACAS") {
    return (
      <>
        <Titulo sub="Configuración manual de grupos, jornadas y horarios.">
          Armar torneo · {estado.ciudad}
        </Titulo>
        <EmptyState
          titulo="Lógica en preparación para este formato"
          descripcion="Armar torneo ya está visible para todas las paradas. Por ahora el flujo de armado manual está activo para paradas formato Caracas; la lógica de las demás sedes se trabajará aparte."
        />
      </>
    );
  }

  if (estado.equipos.length === 0) {
    return (
      <>
        <Titulo sub="Configuración manual de grupos, jornadas y horarios para paradas formato Caracas.">
          Armar torneo
        </Titulo>
        <EmptyState
          titulo="No hay equipos aprobados todavía"
          descripcion="Aprueba primero las preinscripciones de esta parada para poder distribuir los equipos en grupos."
        />
      </>
    );
  }

  return (
    <>
      <Titulo sub="Exclusivo de Admin. Distribuye los equipos aprobados en grupos pares y arma las jornadas con horario (sin canchas).">
        Armar torneo · {estado.ciudad}
      </Titulo>
      <ArmarTorneoView key={estado.edicionId} inicial={estado} />
    </>
  );
}

export default function ArmarTorneoPage({
  searchParams,
}: {
  searchParams: SearchParamsArmar;
}) {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
