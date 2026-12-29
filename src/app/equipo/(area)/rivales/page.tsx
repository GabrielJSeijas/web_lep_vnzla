import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MisRivalesView } from "@/components/equipo/MisRivalesView";
import { puedeVerTorneoEquipo } from "@/lib/equipo/preinscripcion";
import { requireEquipo } from "@/server/auth/guardas";
import {
  getDetallesSeriesDeMiEdicion,
  getFixturePorEquipoDeMiEdicion,
  getGruposDeMiEdicion,
  getMiEquipo,
  getRivalesDeMiGrupo,
  getSeriesDeMiEdicion,
} from "@/server/queries/equipo";

export const metadata: Metadata = { title: "Mis Rivales" };

function EsqueletoRivales() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Cargando Mis Rivales">
      <div className="h-16 animate-pulse rounded-2xl bg-white" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-36 animate-pulse rounded-2xl bg-white" />
        <div className="h-36 animate-pulse rounded-2xl bg-white" />
        <div className="h-36 animate-pulse rounded-2xl bg-white" />
        <div className="h-36 animate-pulse rounded-2xl bg-white" />
      </div>
    </div>
  );
}

export default function PaginaMisRivales() {
  return (
    <Suspense fallback={<EsqueletoRivales />}>
      <MisRivalesContenido />
    </Suspense>
  );
}

async function MisRivalesContenido() {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);

  if (!mi) {
    return (
      <div className="rounded-2xl border bg-white p-6 text-center shadow-sm">
        <p className="text-base font-black text-[#16296e]">
          Tu usuario todavía no tiene un equipo asignado
        </p>
        <Link
          href="/equipo"
          className="mt-4 inline-flex text-xs font-bold text-[#16296e] underline underline-offset-2"
        >
          Volver a Mi Equipo
        </Link>
      </div>
    );
  }

  if (!puedeVerTorneoEquipo(mi.situacion, mi.edicion.situacion)) redirect("/equipo");

  const [grupos, series, detallesPorPartidoId, fixturePorEquipo] =
    await Promise.all([
      getGruposDeMiEdicion(mi),
      getSeriesDeMiEdicion(mi),
      getDetallesSeriesDeMiEdicion(mi),
      getFixturePorEquipoDeMiEdicion(mi),
    ]);

  const rivales = getRivalesDeMiGrupo(mi, grupos, series);

  return (
    <MisRivalesView
      mi={mi}
      rivales={rivales}
      detallesPorPartidoId={detallesPorPartidoId}
      fixturePorEquipo={fixturePorEquipo}
    />
  );
}
