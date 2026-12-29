import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MiEquipoView } from "@/components/equipo/MiEquipoView";
import { MiInscripcionView } from "@/components/equipo/MiInscripcionView";
import { puedeVerTorneoEquipo } from "@/lib/equipo/preinscripcion";
import { obtenerMiInscripcion } from "@/server/actions/mi-inscripcion";
import { requireEquipo } from "@/server/auth/guardas";
import {
  getDetallesSeriesDeMiEdicion,
  getFixturePorEquipoDeMiEdicion,
  getGruposDeMiEdicion,
  getMiEquipo,
  getMiNomina,
  getSeriesDeMiEdicion,
  obtenerResumenProximoYUltimo,
} from "@/server/queries/equipo";

export const metadata: Metadata = { title: "Mi Equipo" };

function EsqueletoMiEquipo() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Cargando Mi Equipo">
      <div className="h-24 animate-pulse rounded-2xl bg-white" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-44 animate-pulse rounded-2xl bg-[#16296e]/15" />
        <div className="h-44 animate-pulse rounded-2xl bg-white" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-white" />
    </div>
  );
}

export default function PaginaMiEquipo() {
  return (
    <Suspense fallback={<EsqueletoMiEquipo />}>
      <MiEquipoContenido />
    </Suspense>
  );
}

async function MiEquipoContenido() {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);

  if (!mi) {
    return (
      <div className="rounded-2xl border bg-white p-6 text-center shadow-sm">
        <p className="text-base font-black text-[#16296e]">
          Tu usuario todavía no tiene un equipo asignado
        </p>
        <p className="mt-1 text-sm text-[#64748b]">
          Escríbenos por WhatsApp y lo resolvemos enseguida.
        </p>
        <Link
          href="/equipo/torneo"
          className="mt-4 inline-flex text-xs font-bold text-[#16296e] underline underline-offset-2"
        >
          Ir a Torneo
        </Link>
      </div>
    );
  }

  // Vista 1 (pre-torneo): mientras no esté EN_JUEGO (o no esté APROBADO), solo su propia inscripción.
  if (!puedeVerTorneoEquipo(mi.situacion, mi.edicion.situacion)) {
    const datos = await obtenerMiInscripcion();
    if (!datos) return null;
    return <MiInscripcionView datos={datos} />;
  }

  const [nomina, grupos, series, detallesPorPartidoId, fixturePorEquipo] =
    await Promise.all([
      getMiNomina(mi.id),
      getGruposDeMiEdicion(mi),
      getSeriesDeMiEdicion(mi),
      getDetallesSeriesDeMiEdicion(mi),
      getFixturePorEquipoDeMiEdicion(mi),
    ]);

  const { proximo, ultimo } = obtenerResumenProximoYUltimo(series, mi.id);

  return (
    <MiEquipoView
      mi={mi}
      nomina={nomina}
      grupos={grupos}
      proximo={proximo}
      ultimo={ultimo}
      detallesPorPartidoId={detallesPorPartidoId}
      fixturePorEquipo={fixturePorEquipo}
    />
  );
}
