import { PanelPreinscripciones } from "@/components/admin/preinscripciones/PanelPreinscripciones";
import { EmptyState } from "@/components/admin/ui";
import { soloLecturaParaMesa } from "@/lib/fase2/ui";
import { resolverParadaActiva } from "@/server/adapters/panel/parada";
import { minimoParaAprobar } from "@/lib/admin/minimos";
import { obtenerMinimosAprobacion } from "@/server/adapters/panel/minimos";
import { colaPreinscripciones, minJugadoresParaAprobar } from "@/server/adapters/panel/preinscripciones";

export const metadata = { title: "Preinscripciones" };

const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Preinscripciones({ searchParams }: PageProps<"/admin/preinscripciones">) {
  const q = await searchParams;
  const { sesion, edicion } = await resolverParadaActiva(q);
  if (!edicion) return <EmptyState titulo="Aún no hay paradas" descripcion="Cuando exista una parada, aquí verás sus inscripciones." />;

  const [items, global, minimos] = await Promise.all([colaPreinscripciones(edicion.id), minJugadoresParaAprobar(), obtenerMinimosAprobacion()]);
  const minimo = minimoParaAprobar(minimos, edicion.formato, global);
  const id = Number(un(q.id)) || undefined;
  return (
    <PanelPreinscripciones
      // Al cambiar de parada el componente se reinicia: filtros, selección y decisiones no se arrastran.
      key={edicion.id}
      items={items}
      minimo={minimo}
      soloLectura={soloLecturaParaMesa(sesion.rol, edicion.situacion)}
      inicial={{ estado: un(q.estado) ?? un(q.situacion)?.toLowerCase(), id }}
    />
  );
}
