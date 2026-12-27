import type { Metadata } from "next";
import Link from "next/link";
import { MisRivalesView } from "@/components/equipo/MisRivalesView";
import { armarRivalesDeMiGrupo } from "@/lib/equipo/contratos";
import { requireEquipo } from "@/server/auth/guardas";
import {
  getDatosTorneoParaMiEquipo,
  getMiEquipoVista,
} from "@/server/queries/equipo-vista";

export const metadata: Metadata = { title: "Mis Rivales" };

export default async function PaginaMisRivales() {
  const sesion = await requireEquipo();
  const mi = await getMiEquipoVista(sesion.id);

  if (!mi) {
    return (
      <div className="rounded-2xl border bg-white p-6 text-center shadow-sm">
        <p className="text-base font-black text-[#0f2147]">
          Tu usuario todavía no tiene un equipo asignado
        </p>
        <Link
          href="/equipo"
          className="mt-4 inline-flex text-xs font-bold text-[#0f2147] underline underline-offset-2"
        >
          Volver a Mi Equipo
        </Link>
      </div>
    );
  }

  const datos = await getDatosTorneoParaMiEquipo(mi);
  const rivales = armarRivalesDeMiGrupo(mi, datos.grupos, datos.series);

  return (
    <MisRivalesView
      mi={mi}
      rivales={rivales}
      detallesPorPartidoId={datos.detallesPorPartidoId}
      fixturePorEquipo={datos.fixturePorEquipo}
    />
  );
}
