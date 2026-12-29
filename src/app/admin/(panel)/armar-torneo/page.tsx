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

  const params = await searchParams;
  const { edicion } = await resolverParadaActiva(params);
  const pasoRaw = Array.isArray(params.paso) ? params.paso[0] : params.paso;
  const pasoInicial: 1 | 2 = pasoRaw === "2" ? 2 : 1;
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

  if (estado.equipos.length === 0) {
    return (
      <>
        <Titulo sub="Configuración manual de grupos, jornadas y horarios.">
          Armar torneo · {estado.ciudad}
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
      <Titulo sub="Exclusivo de Admin. Distribuye los equipos aprobados en grupos pares y arma las jornadas con horario (las canchas se asignan automáticamente al publicar).">
        Armar torneo · {estado.ciudad}
      </Titulo>
      <ArmarTorneoView
        key={`${estado.edicionId}-${estado.totalCanchas ?? 5}-${(estado.horasBloques ?? []).join(",")}`}
        inicial={estado}
        pasoInicial={pasoInicial}
      />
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
