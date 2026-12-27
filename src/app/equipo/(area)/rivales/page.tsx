import type { Metadata } from "next";
import Link from "next/link";
import { MisRivalesView } from "@/components/equipo/MisRivalesView";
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

export default async function PaginaMisRivales() {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);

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
