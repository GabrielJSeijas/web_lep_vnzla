import type { Metadata } from "next";
import Link from "next/link";
import { MiEquipoView } from "@/components/equipo/MiEquipoView";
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

export default async function PaginaMiEquipo() {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);

  if (!mi) {
    return (
      <div className="rounded-2xl border bg-white p-6 text-center shadow-sm">
        <p className="text-base font-black text-[#0f2147]">
          Tu usuario todavía no tiene un equipo asignado
        </p>
        <p className="mt-1 text-sm text-[#64748b]">
          Escríbenos por WhatsApp y lo resolvemos enseguida.
        </p>
        <Link
          href="/equipo/torneo"
          className="mt-4 inline-flex text-xs font-bold text-[#0f2147] underline underline-offset-2"
        >
          Ir a Torneo
        </Link>
      </div>
    );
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
