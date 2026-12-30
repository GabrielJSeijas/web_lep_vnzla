import { BasesCompeticion } from "./Bases";
import { getEstadosConEdiciones } from "@/server/queries/ediciones";

/** Lo que cambia en la portada según el estado real de las paradas (sin etapa global). */
export async function BloqueEtapa() {
  const estados = await getEstadosConEdiciones();
  const hayEnJuego = estados.flatMap((e) => e.ediciones).some((e) => e.situacion === "EN_JUEGO");
  if (hayEnJuego) return null; // AccesoEquipos ya se muestra fijo arriba en portada.
  return <BasesCompeticion />;
}
