import { PanelEquipos } from "@/components/admin/equipos/PanelEquipos";
import { EmptyState } from "@/components/admin/ui";
import { soloLecturaParaMesa } from "@/lib/fase2/ui";
import { hayPruebas } from "@/server/adapters/panel/almacen-prueba";
import { equiposDeParada, opcionesParaAsignar } from "@/server/adapters/panel/equipos";
import { resolverParadaActiva } from "@/server/adapters/panel/parada";
import { modoFase2 } from "@/server/fase2/implementacion";

export const metadata = { title: "Equipos" };

const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Equipos({ searchParams }: PageProps<"/admin/equipos">) {
  const q = await searchParams;
  const { sesion, edicion } = await resolverParadaActiva(q);
  if (!edicion) return <EmptyState titulo="Aún no hay paradas" descripcion="Cuando exista una parada, aquí verás sus equipos." />;

  const [equipos, opciones] = await Promise.all([equiposDeParada(edicion.id), opcionesParaAsignar(edicion.id)]);
  return (
    <PanelEquipos
      // Cambiar de parada reinicia filtros, selección y formularios abiertos.
      key={edicion.id}
      equipos={equipos}
      opciones={opciones}
      edicionId={edicion.id}
      soloLectura={soloLecturaParaMesa(sesion.rol, edicion.situacion)}
      revisionJugadores={hayPruebas() || modoFase2() === "real"}
      inicial={{ equipoId: Number(un(q.equipoId)) || undefined, filtro: un(q.filtro) }}
    />
  );
}
